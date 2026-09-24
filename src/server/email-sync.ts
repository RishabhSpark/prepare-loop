import { todayFor } from "@/core/dates";
import {
  ExtractionParseError,
  buildGmailQuery,
  proposeChange,
  type Extraction,
} from "@/core/email";
import type { Db } from "@/db/client";
import { listApplications } from "@/db/repos/applications";
import { listCompanies } from "@/db/repos/companies";
import { addSuggestion, processedMessageIds, recordMessage } from "@/db/repos/email";
import { markGmailSynced } from "@/db/repos/gmail";
import type { EmailForExtraction } from "./llm";
import type { GmailMessage } from "./gmail";
import { HttpError } from "./http";

export type MailSource = {
  listMessageIds(query: string, max?: number): Promise<string[]>;
  getMessage(id: string): Promise<GmailMessage>;
};

export type SyncResult = {
  found: number;
  alreadyProcessed: number;
  suggestions: number;
  notJobRelated: number;
  failed: number;
  /** Set when the sync stopped early (e.g. the language model is rate limiting). */
  stoppedEarly: string | null;
};

export const MAX_MESSAGES_PER_SYNC = 200;

/**
 * Fetches recent job-related messages, asks the model about each new one, and records
 * suggestions. Nothing in the user's pipeline is changed here — suggestions wait for
 * approval in the inbox.
 */
export async function syncEmail(
  db: Db,
  userId: string,
  {
    mail,
    extract,
    lookbackDays,
    timeZone,
    now = () => new Date(),
  }: {
    mail: MailSource;
    extract: (email: EmailForExtraction) => Promise<Extraction>;
    lookbackDays: number;
    timeZone: string;
    now?: () => Date;
  },
): Promise<SyncResult> {
  const ids = await mail.listMessageIds(buildGmailQuery(lookbackDays), MAX_MESSAGES_PER_SYNC);
  const done = await processedMessageIds(db, userId, ids);
  const result: SyncResult = {
    found: ids.length,
    alreadyProcessed: done.size,
    suggestions: 0,
    notJobRelated: 0,
    failed: 0,
    stoppedEarly: null,
  };

  // Oldest first, so stage moves are proposed in the order they happened.
  for (const id of ids.filter((i) => !done.has(i)).reverse()) {
    const m = await mail.getMessage(id);
    const receivedDate = todayFor(timeZone, new Date(m.internalDate || now().getTime()));
    const base = {
      gmailMessageId: m.id,
      receivedDate,
      sender: m.from,
      subject: m.subject,
      snippet: m.snippet,
    };
    let extraction: Extraction;
    try {
      extraction = await extract({
        from: m.from,
        subject: m.subject,
        date: m.date,
        snippet: m.snippet.slice(0, 500),
      });
    } catch (error) {
      result.failed += 1;
      if (error instanceof ExtractionParseError) {
        // A reply we can't use: remember it so it isn't retried forever.
        await recordMessage(db, userId, {
          ...base,
          parseStatus: "failed",
          parseError: error.message,
        });
        continue;
      }
      if (error instanceof HttpError) {
        // Not recorded, so the next sync tries again.
        if (error.status === 429) {
          result.stoppedEarly =
            "The language model is rate limiting requests. Try syncing again later.";
          break;
        }
        continue;
      }
      throw error;
    }

    if (extraction.eventType === "not_job_related") {
      await recordMessage(db, userId, {
        ...base,
        parseStatus: "not_job_related",
        extracted: extraction,
      });
      result.notJobRelated += 1;
      continue;
    }
    const message = await recordMessage(db, userId, {
      ...base,
      parseStatus: "parsed",
      extracted: extraction,
    });
    const proposal = proposeChange(
      extraction,
      receivedDate,
      await listCompanies(db, userId),
      (await listApplications(db, userId)).map((a) => ({
        id: a.id,
        companyId: a.companyId,
        role: a.role,
        stage: a.stage,
        updatedAt: a.updatedAt.getTime(),
      })),
    );
    if (proposal && (await addSuggestion(db, userId, message.id, proposal)))
      result.suggestions += 1;
  }

  await markGmailSynced(db, userId, now());
  return result;
}
