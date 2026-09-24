import {
  EXTRACTION_SYSTEM_PROMPT,
  extractionUserPrompt,
  parseExtraction,
  type Extraction,
} from "@/core/email";
import { HttpError, fetchWithRetry, type Fetch, type Sleep } from "./http";

export type LlmConfig = { baseUrl: string; apiKey: string; model: string };

/** The configured OpenAI-compatible endpoint, or null if email extraction isn't set up. */
export function llmConfig(): LlmConfig | null {
  const baseUrl = process.env.LLM_BASE_URL;
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;
  return baseUrl && apiKey && model
    ? { baseUrl: baseUrl.replace(/\/+$/, ""), apiKey, model }
    : null;
}

export type EmailForExtraction = { from: string; subject: string; date: string; snippet: string };

/**
 * Asks the model to classify one email. Only the sender, subject, date and snippet are
 * sent. Throws HttpError for API failures and ExtractionParseError for unusable replies.
 */
export async function extractJobEmail(
  fetchFn: Fetch,
  config: LlmConfig,
  email: EmailForExtraction,
  sleep?: Sleep,
): Promise<Extraction> {
  const res = await fetchWithRetry(
    fetchFn,
    `${config.baseUrl}/chat/completions`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({
        model: config.model,
        temperature: 0,
        messages: [
          { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
          { role: "user", content: extractionUserPrompt(email) },
        ],
      }),
    },
    sleep ? { sleep } : {},
  );
  if (!res.ok) throw new HttpError(res.status, `The language model API returned ${res.status}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return parseExtraction(json.choices?.[0]?.message?.content ?? "");
}
