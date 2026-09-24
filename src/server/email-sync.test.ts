import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExtractionParseError, type Extraction } from "@/core/email";
import { exportUserData } from "@/db/backup";
import { openTestDb, type Db } from "@/db/client";
import {
  createApplication,
  getApplication,
  listApplications,
  listStageEvents,
} from "@/db/repos/applications";
import { createCompany, listCompanies } from "@/db/repos/companies";
import {
  approveSuggestion,
  countPendingSuggestions,
  listPendingSuggestions,
  listRecentMessages,
  rejectSuggestion,
} from "@/db/repos/email";
import { NotFoundError, ValidationError } from "@/db/repos/errors";
import { createUser } from "@/db/test-helpers";
import { syncEmail, type MailSource } from "./email-sync";
import type { GmailMessage } from "./gmail";
import { HttpError } from "./http";

const today = "2026-09-24";

function message(id: string, subject: string, day: number): GmailMessage {
  return {
    id,
    from: "Acme Recruiting <jobs@acme.example>",
    subject,
    date: `Sep ${day}, 2026`,
    internalDate: Date.parse(`2026-09-${String(day).padStart(2, "0")}T12:00:00Z`),
    snippet: `Snippet for ${subject} &amp; more`,
  };
}

function mailbox(messages: GmailMessage[]): MailSource {
  return {
    // Gmail lists newest first.
    listMessageIds: vi.fn(async () => [...messages].reverse().map((m) => m.id)),
    getMessage: vi.fn(async (id: string) => messages.find((m) => m.id === id)!),
  };
}

const extraction = (eventType: Extraction["eventType"], company = "Acme Inc"): Extraction => ({
  company,
  role: "Backend Engineer",
  eventType,
  date: null,
  confidence: 0.9,
});

describe("email sync", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
  });

  const run = (
    mail: MailSource,
    extract: (e: { subject: string }) => Promise<Extraction>,
    userId = alice,
  ) =>
    syncEmail(db, userId, {
      mail,
      extract,
      lookbackDays: 30,
      timeZone: "UTC",
      now: () => new Date("2026-09-24T12:00:00Z"),
    });

  it("turns job emails into pending suggestions without changing anything", async () => {
    const mail = mailbox([
      message("m1", "Thanks for applying", 18),
      message("m2", "Your weekly newsletter", 19),
      message("m3", "Interview with Globex", 20),
    ]);
    const extract = vi.fn(async (e: { subject: string }) =>
      e.subject.includes("applying")
        ? extraction("application_confirmation")
        : e.subject.includes("Interview")
          ? extraction("interview_invite", "Globex")
          : extraction("not_job_related"),
    );
    const before = await exportUserData(db, alice);
    const result = await run(mail, extract);

    expect(result).toEqual({
      found: 3,
      alreadyProcessed: 0,
      suggestions: 2,
      notJobRelated: 1,
      failed: 0,
      stoppedEarly: null,
    });
    // Nothing applied: no companies or applications were created.
    expect(await listCompanies(db, alice)).toEqual([]);
    expect(await listApplications(db, alice)).toEqual([]);
    expect((await exportUserData(db, alice)).data.applications).toEqual(before.data.applications);

    const pending = await listPendingSuggestions(db, alice);
    expect(
      pending.map((p) => [
        p.email.subject,
        p.proposed.kind,
        p.proposed.kind === "create_application" && p.proposed.stage,
      ]),
    ).toEqual([
      ["Interview with Globex", "create_application", "recruiter_screen"],
      ["Thanks for applying", "create_application", "applied"],
    ]);
    expect(pending[1]!.email).toMatchObject({
      receivedDate: "2026-09-18",
      snippet: "Snippet for Thanks for applying &amp; more",
    });
    expect(await countPendingSuggestions(db, bob)).toBe(0);
  });

  it("stores only metadata and a snippet, and skips processed messages", async () => {
    const mail = mailbox([message("m1", "Thanks for applying", 18)]);
    const extract = vi.fn(async () => extraction("application_confirmation"));
    await run(mail, extract);
    const second = await run(mail, extract);
    expect(extract).toHaveBeenCalledTimes(1);
    expect(second).toMatchObject({ found: 1, alreadyProcessed: 1, suggestions: 0 });
    const [stored] = await listRecentMessages(db, alice);
    expect(Object.keys(stored!).sort()).toEqual(
      [
        "createdAt",
        "extracted",
        "gmailMessageId",
        "id",
        "parseError",
        "parseStatus",
        "receivedDate",
        "sender",
        "snippet",
        "subject",
        "updatedAt",
        "userId",
      ].sort(),
    );
  });

  it("records unparseable replies, retries API errors next time, and stops on rate limits", async () => {
    const mail = mailbox([
      message("a", "one", 18),
      message("b", "two", 19),
      message("c", "three", 20),
    ]);
    const extract = vi
      .fn()
      .mockRejectedValueOnce(new ExtractionParseError("garbage"))
      .mockRejectedValueOnce(new HttpError(500, "boom"))
      .mockRejectedValueOnce(new HttpError(429, "slow down"));
    const result = await run(mail, extract);
    expect(result).toMatchObject({ failed: 3, suggestions: 0 });
    expect(result.stoppedEarly).toMatch(/rate limiting/);
    expect(
      (await listRecentMessages(db, alice)).map((m) => [
        m.gmailMessageId,
        m.parseStatus,
        m.parseError,
      ]),
    ).toEqual([["a", "failed", "garbage"]]);

    const retry = vi.fn(async () => extraction("not_job_related"));
    const again = await run(mail, retry);
    expect(retry).toHaveBeenCalledTimes(2); // b and c; a was recorded as failed
    expect(again).toMatchObject({ alreadyProcessed: 1, notJobRelated: 2 });
  });

  it("doesn't duplicate a suggestion that is already pending", async () => {
    const mail = mailbox([
      message("a", "Thanks for applying", 18),
      message("b", "Application received", 19),
    ]);
    const result = await run(mail, async () => extraction("application_confirmation"));
    expect(result.suggestions).toBe(1);
  });

  it("applies a suggestion only when approved, recording it as from email", async () => {
    const acme = (await createCompany(db, alice, { name: "Acme", tier: 1 })).id;
    const app = await createApplication(
      db,
      alice,
      { companyId: acme, role: "Backend Engineer", source: "referral", stage: "applied" },
      today,
    );
    await run(mailbox([message("m1", "Interview invite", 20)]), async () =>
      extraction("interview_invite"),
    );
    const [s] = await listPendingSuggestions(db, alice);
    expect(s!.proposed).toMatchObject({
      kind: "update_stage",
      applicationId: app.id,
      toStage: "recruiter_screen",
    });
    expect((await getApplication(db, alice, app.id))?.stage).toBe("applied");

    await expect(async () => await approveSuggestion(db, bob, s!.id, today)).rejects.toThrow(
      NotFoundError,
    );
    await approveSuggestion(db, alice, s!.id, today, { stage: "technical_screen" });
    expect((await getApplication(db, alice, app.id))?.stage).toBe("technical_screen");
    expect((await listStageEvents(db, alice, app.id))[0]).toMatchObject({
      toStage: "technical_screen",
      source: "email_suggestion",
    });
    await expect(async () => await approveSuggestion(db, alice, s!.id, today)).rejects.toThrow(
      ValidationError,
    );
    expect(await countPendingSuggestions(db, alice)).toBe(0);
  });

  it("creates the company and application on approval, with edits", async () => {
    await run(mailbox([message("m1", "Thanks for applying", 18)]), async () =>
      extraction("application_confirmation", "Hooli"),
    );
    const [s] = await listPendingSuggestions(db, alice);
    await approveSuggestion(db, alice, s!.id, today, {
      companyName: "Hooli XYZ",
      newCompanyTier: 1,
      role: "Platform Engineer",
    });
    const [created] = await listApplications(db, alice);
    expect(created).toMatchObject({
      companyName: "Hooli XYZ",
      companyTier: 1,
      role: "Platform Engineer",
      stage: "applied",
      appliedDate: "2026-09-18",
    });
  });

  it("rejects without changing anything", async () => {
    await run(mailbox([message("m1", "Offer letter", 18)]), async () => extraction("offer"));
    const [s] = await listPendingSuggestions(db, alice);
    await rejectSuggestion(db, alice, s!.id);
    expect(await listApplications(db, alice)).toEqual([]);
    await expect(async () => await rejectSuggestion(db, alice, s!.id)).rejects.toThrow(
      ValidationError,
    );
  });
});
