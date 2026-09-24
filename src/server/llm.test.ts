import { describe, expect, it, vi } from "vitest";
import { ExtractionParseError } from "@/core/email";
import { HttpError } from "./http";
import { extractJobEmail } from "./llm";

const config = { baseUrl: "https://llm.example/v1", apiKey: "k", model: "m" };
const email = {
  from: "jobs@acme.com",
  subject: "Thanks for applying",
  date: "Sun, 20 Sep 2026",
  snippet: "We got it",
};
const reply = (content: string, status = 200) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });

describe("extractJobEmail", () => {
  it("sends only sender, subject, date and snippet and parses the JSON reply", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(
        reply(
          '{"company":"Acme","role":null,"eventType":"application_confirmation","date":null,"confidence":0.8}',
        ),
      );
    const result = await extractJobEmail(fetchFn, config, email);
    expect(result).toMatchObject({ company: "Acme", eventType: "application_confirmation" });
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toBe("https://llm.example/v1/chat/completions");
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe("m");
    expect(body.messages[1].content).toBe(
      "From: jobs@acme.com\nSubject: Thanks for applying\nDate: Sun, 20 Sep 2026\nSnippet: We got it",
    );
    expect(init.headers.Authorization).toBe("Bearer k");
  });

  it("retries rate limits, then reports API errors", async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const fetchFn = vi.fn().mockResolvedValue(new Response("slow down", { status: 429 }));
    await expect(extractJobEmail(fetchFn, config, email, sleep)).rejects.toBeInstanceOf(HttpError);
    expect(fetchFn).toHaveBeenCalledTimes(4);
  });

  it("reports unusable replies", async () => {
    const fetchFn = vi.fn().mockResolvedValue(reply("no idea"));
    await expect(extractJobEmail(fetchFn, config, email)).rejects.toBeInstanceOf(
      ExtractionParseError,
    );
  });
});
