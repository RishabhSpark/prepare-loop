import { z } from "zod";
import { isISODate, type ISODate } from "./dates";
import { CLOSED_STAGES, type ApplicationSource, type ApplicationStage } from "./domain";

// ---------------------------------------------------------------------------
// Gmail search
// ---------------------------------------------------------------------------

const SUBJECT_TERMS = [
  "application",
  "applied",
  "applying",
  "interview",
  "offer",
  "position",
  "role",
  "candidacy",
  "opportunity",
  '"next steps"',
  '"thank you for your interest"',
  "recruiter",
  "hiring",
];

const ATS_SENDERS = [
  "greenhouse.io",
  "lever.co",
  "ashbyhq.com",
  "myworkday.com",
  "workday.com",
  "smartrecruiters.com",
  "icims.com",
  "jobvite.com",
  "linkedin.com",
];

/** A Gmail search for likely job-related mail from the last `days` days. */
export function buildGmailQuery(days: number): string {
  return [
    `newer_than:${Math.max(1, Math.round(days))}d`,
    `(subject:(${SUBJECT_TERMS.join(" OR ")}) OR from:(${ATS_SENDERS.join(" OR ")}))`,
    "-in:chats",
  ].join(" ");
}

// ---------------------------------------------------------------------------
// LLM extraction
// ---------------------------------------------------------------------------

export const EMAIL_EVENT_TYPES = [
  "application_confirmation",
  "interview_invite",
  "rejection",
  "offer",
  "recruiter_outreach",
  "not_job_related",
] as const;
export type EmailEventType = (typeof EMAIL_EVENT_TYPES)[number];

const blankToNull = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null));

export const extractionSchema = z.object({
  company: blankToNull,
  role: blankToNull,
  eventType: z.enum(EMAIL_EVENT_TYPES),
  date: blankToNull.transform((v) => (v && isISODate(v.slice(0, 10)) ? v.slice(0, 10) : null)),
  confidence: z.coerce.number().min(0).max(1),
});
export type Extraction = z.infer<typeof extractionSchema>;

export class ExtractionParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExtractionParseError";
  }
}

/** Parses the model's reply, tolerating code fences and prose around the JSON object. */
export function parseExtraction(reply: string): Extraction {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start === -1 || end < start) throw new ExtractionParseError("No JSON object in the reply");
  let json: unknown;
  try {
    json = JSON.parse(reply.slice(start, end + 1));
  } catch {
    throw new ExtractionParseError("The reply wasn't valid JSON");
  }
  const parsed = extractionSchema.safeParse(json);
  if (!parsed.success) {
    throw new ExtractionParseError(
      `Unexpected reply: ${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}`,
    );
  }
  return parsed.data;
}

export const EXTRACTION_SYSTEM_PROMPT = `You classify job-search emails. Reply with ONLY a JSON object:
{"company": string|null, "role": string|null, "eventType": one of ${EMAIL_EVENT_TYPES.map((t) => `"${t}"`).join(", ")}, "date": "YYYY-MM-DD"|null, "confidence": number between 0 and 1}
- company: the hiring company (not the job board or ATS vendor).
- role: the job title if mentioned.
- date: the date of the event (for interview invites, the interview date if stated; otherwise the email date).
- Use "not_job_related" for anything that isn't about the recipient's own job applications.`;

export function extractionUserPrompt(email: {
  from: string;
  subject: string;
  date: string;
  snippet: string;
}): string {
  return `From: ${email.from}\nSubject: ${email.subject}\nDate: ${email.date}\nSnippet: ${email.snippet}`;
}

// ---------------------------------------------------------------------------
// Company matching
// ---------------------------------------------------------------------------

const SUFFIXES = new Set([
  "inc",
  "incorporated",
  "llc",
  "ltd",
  "limited",
  "corp",
  "corporation",
  "co",
  "company",
  "gmbh",
  "plc",
  "technologies",
  "technology",
  "labs",
  "group",
  "holdings",
  "hq",
]);

/** "Acme, Inc." → "acme"; "The Globex Corporation" → "globex". */
export function normalizeCompany(name: string): string {
  const words = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  while (words.length > 1 && SUFFIXES.has(words.at(-1)!)) words.pop();
  if (words.length > 1 && words[0] === "the") words.shift();
  return words.join(" ");
}

function levenshtein(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]!;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = prev[j]!;
      prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = temp;
    }
  }
  return prev[b.length]!;
}

/** Similarity of two company names from 0 to 1, after normalisation. */
export function companySimilarity(a: string, b: string): number {
  const x = normalizeCompany(a);
  const y = normalizeCompany(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.replace(/ /g, "") === y.replace(/ /g, "")) return 0.98;
  const distance = levenshtein(x, y);
  return 1 - distance / Math.max(x.length, y.length);
}

export const COMPANY_MATCH_THRESHOLD = 0.85;

/** The best-matching existing company, if any is similar enough. */
export function matchCompany<T extends { id: string; name: string }>(
  name: string | null,
  companies: T[],
): T | null {
  if (!name) return null;
  let best: { company: T; score: number } | null = null;
  for (const c of companies) {
    const score = companySimilarity(name, c.name);
    if (score >= COMPANY_MATCH_THRESHOLD && (!best || score > best.score))
      best = { company: c, score };
  }
  return best?.company ?? null;
}

// ---------------------------------------------------------------------------
// Suggestions
// ---------------------------------------------------------------------------

export type SuggestionApp = {
  id: string;
  companyId: string;
  role: string;
  stage: ApplicationStage;
  updatedAt: number;
};

export type ProposedChange =
  | {
      kind: "create_application";
      companyId: string | null;
      companyName: string;
      role: string;
      stage: ApplicationStage;
      source: ApplicationSource;
      date: ISODate;
    }
  | {
      kind: "update_stage";
      applicationId: string;
      companyName: string;
      role: string;
      fromStage: ApplicationStage;
      toStage: ApplicationStage;
      date: ISODate;
    };

const PROGRESSION: ApplicationStage[] = [
  "wishlist",
  "applied",
  "recruiter_screen",
  "technical_screen",
  "onsite",
];

/** Picks the application an email most likely refers to (open ones, role match, most recent). */
function pickApplication(apps: SuggestionApp[], role: string | null): SuggestionApp | null {
  if (apps.length === 0) return null;
  const open = apps.filter((a) => !CLOSED_STAGES.includes(a.stage));
  const pool = open.length > 0 ? open : apps;
  const score = (a: SuggestionApp) => (role ? companySimilarity(a.role, role) : 0); // reuse string similarity for titles
  return [...pool].sort((a, b) => score(b) - score(a) || b.updatedAt - a.updatedAt)[0]!;
}

/**
 * What an email suggests changing, or null if nothing (not job related, already
 * reflected, or not enough information). Never applied without the user's approval.
 */
export function proposeChange(
  extraction: Extraction,
  emailDate: ISODate,
  companies: { id: string; name: string }[],
  applications: SuggestionApp[],
): ProposedChange | null {
  const { eventType } = extraction;
  if (eventType === "not_job_related" || !extraction.company) return null;
  const company = matchCompany(extraction.company, companies);
  const date = extraction.date ?? emailDate;
  const companyName = company?.name ?? extraction.company;
  const app = company
    ? pickApplication(
        applications.filter((a) => a.companyId === company.id),
        extraction.role,
      )
    : null;

  const create = (
    stage: ApplicationStage,
    source: ApplicationSource = "job_board",
  ): ProposedChange => ({
    kind: "create_application",
    companyId: company?.id ?? null,
    companyName,
    role: extraction.role ?? "",
    stage,
    source,
    date,
  });
  const move = (toStage: ApplicationStage): ProposedChange | null =>
    app && app.stage !== toStage
      ? {
          kind: "update_stage",
          applicationId: app.id,
          companyName,
          role: app.role,
          fromStage: app.stage,
          toStage,
          date,
        }
      : null;

  switch (eventType) {
    case "application_confirmation":
      if (!app) return create("applied");
      return app.stage === "wishlist" ? move("applied") : null;
    case "interview_invite": {
      if (!app) return create("recruiter_screen");
      const i = PROGRESSION.indexOf(app.stage);
      // Next interview stage; stays put once at onsite or beyond.
      if (i === -1 || i >= PROGRESSION.length - 1) return null;
      return move(PROGRESSION[Math.max(i + 1, 2)]!);
    }
    case "rejection":
      return app ? move("rejected") : null;
    case "offer":
      return app ? move("offer") : create("offer");
    case "recruiter_outreach":
      return app ? null : create("wishlist", "recruiter_inbound");
  }
}
