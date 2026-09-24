import { describe, expect, it } from "vitest";
import {
  ExtractionParseError,
  buildGmailQuery,
  companySimilarity,
  matchCompany,
  normalizeCompany,
  parseExtraction,
  proposeChange,
  type Extraction,
  type SuggestionApp,
} from "./email";

describe("buildGmailQuery", () => {
  it("limits to the lookback window and targets job mail", () => {
    const q = buildGmailQuery(30);
    expect(q.startsWith("newer_than:30d ")).toBe(true);
    expect(q).toContain("subject:(");
    expect(q).toContain("greenhouse.io");
    expect(buildGmailQuery(0)).toContain("newer_than:1d");
  });
});

describe("parseExtraction", () => {
  it("parses a plain JSON reply", () => {
    expect(
      parseExtraction(
        '{"company":"Acme","role":"Backend Engineer","eventType":"application_confirmation","date":"2026-09-20","confidence":0.9}',
      ),
    ).toEqual({
      company: "Acme",
      role: "Backend Engineer",
      eventType: "application_confirmation",
      date: "2026-09-20",
      confidence: 0.9,
    });
  });

  it("tolerates code fences, prose, blanks and datetime strings", () => {
    const reply =
      'Sure!\n```json\n{"company":" Acme ","role":"","eventType":"offer","date":"2026-09-20T10:00:00Z","confidence":"0.7"}\n```';
    expect(parseExtraction(reply)).toEqual({
      company: "Acme",
      role: null,
      eventType: "offer",
      date: "2026-09-20",
      confidence: 0.7,
    });
  });

  it("rejects unusable replies", () => {
    expect(() => parseExtraction("I can't help with that")).toThrow(ExtractionParseError);
    expect(() => parseExtraction("{not json}")).toThrow(ExtractionParseError);
    expect(() => parseExtraction('{"eventType":"party","confidence":1}')).toThrow(
      ExtractionParseError,
    );
    expect(() => parseExtraction('{"eventType":"offer","confidence":3}')).toThrow(
      ExtractionParseError,
    );
  });

  it("drops invalid dates rather than failing", () => {
    expect(
      parseExtraction('{"eventType":"offer","date":"next Tuesday","confidence":0.5}').date,
    ).toBeNull();
  });
});

describe("company matching", () => {
  it("normalises legal suffixes, punctuation and articles", () => {
    expect(normalizeCompany("Acme, Inc.")).toBe("acme");
    expect(normalizeCompany("The Globex Corporation")).toBe("globex");
    expect(normalizeCompany("Initech Technologies Ltd")).toBe("initech");
    expect(normalizeCompany("AT&T")).toBe("at and t");
    expect(normalizeCompany("Inc")).toBe("inc");
  });

  it("scores similarity", () => {
    expect(companySimilarity("Acme Inc", "ACME")).toBe(1);
    expect(companySimilarity("Data Dog", "Datadog")).toBe(0.98);
    expect(companySimilarity("Stripe", "Stripe Payments")).toBeLessThan(0.85);
    expect(companySimilarity("Globex", "Glbex")).toBeGreaterThan(0.8);
  });

  it("returns the best match above the threshold, or null", () => {
    const companies = [
      { id: "1", name: "Acme" },
      { id: "2", name: "Acme Robotics" },
      { id: "3", name: "Globex" },
    ];
    expect(matchCompany("ACME, Inc.", companies)?.id).toBe("1");
    expect(matchCompany("Acme Robotics LLC", companies)?.id).toBe("2");
    expect(matchCompany("Hooli", companies)).toBeNull();
    expect(matchCompany(null, companies)).toBeNull();
  });
});

describe("proposeChange", () => {
  const companies = [
    { id: "acme", name: "Acme" },
    { id: "globex", name: "Globex" },
  ];
  const app = (
    id: string,
    companyId: string,
    stage: SuggestionApp["stage"],
    role = "SWE",
    updatedAt = 1,
  ) => ({
    id,
    companyId,
    stage,
    role,
    updatedAt,
  });
  const ex = (eventType: Extraction["eventType"], extra: Partial<Extraction> = {}): Extraction => ({
    company: "Acme Inc",
    role: "Backend Engineer",
    eventType,
    date: null,
    confidence: 0.9,
    ...extra,
  });
  const emailDate = "2026-09-20";

  it("ignores non-job mail and mail without a company", () => {
    expect(proposeChange(ex("not_job_related"), emailDate, companies, [])).toBeNull();
    expect(proposeChange(ex("offer", { company: null }), emailDate, companies, [])).toBeNull();
  });

  it("proposes creating an application for a confirmation with no match", () => {
    expect(
      proposeChange(ex("application_confirmation", { company: "Hooli" }), emailDate, companies, []),
    ).toEqual({
      kind: "create_application",
      companyId: null,
      companyName: "Hooli",
      role: "Backend Engineer",
      stage: "applied",
      source: "job_board",
      date: emailDate,
    });
  });

  it("uses the matched company and the extracted date", () => {
    const p = proposeChange(
      ex("application_confirmation", { date: "2026-09-18" }),
      emailDate,
      companies,
      [],
    );
    expect(p).toMatchObject({
      kind: "create_application",
      companyId: "acme",
      companyName: "Acme",
      date: "2026-09-18",
    });
  });

  it("moves a wishlist application to applied, and ignores repeats", () => {
    expect(
      proposeChange(ex("application_confirmation"), emailDate, companies, [
        app("a", "acme", "wishlist"),
      ]),
    ).toEqual({
      kind: "update_stage",
      applicationId: "a",
      companyName: "Acme",
      role: "SWE",
      fromStage: "wishlist",
      toStage: "applied",
      date: emailDate,
    });
    expect(
      proposeChange(ex("application_confirmation"), emailDate, companies, [
        app("a", "acme", "applied"),
      ]),
    ).toBeNull();
  });

  it("advances one interview stage per invite", () => {
    const next = (stage: SuggestionApp["stage"]) =>
      proposeChange(ex("interview_invite"), emailDate, companies, [app("a", "acme", stage)]);
    expect(next("applied")).toMatchObject({ toStage: "recruiter_screen" });
    expect(next("wishlist")).toMatchObject({ toStage: "recruiter_screen" });
    expect(next("recruiter_screen")).toMatchObject({ toStage: "technical_screen" });
    expect(next("technical_screen")).toMatchObject({ toStage: "onsite" });
    expect(next("onsite")).toBeNull();
    expect(next("offer")).toBeNull();
    expect(proposeChange(ex("interview_invite"), emailDate, companies, [])).toMatchObject({
      kind: "create_application",
      stage: "recruiter_screen",
    });
  });

  it("handles rejections and offers", () => {
    expect(
      proposeChange(ex("rejection"), emailDate, companies, [app("a", "acme", "onsite")]),
    ).toMatchObject({
      toStage: "rejected",
    });
    expect(proposeChange(ex("rejection"), emailDate, companies, [])).toBeNull();
    expect(
      proposeChange(ex("rejection"), emailDate, companies, [app("a", "acme", "rejected")]),
    ).toBeNull();
    expect(
      proposeChange(ex("offer"), emailDate, companies, [app("a", "acme", "onsite")]),
    ).toMatchObject({
      toStage: "offer",
    });
    expect(proposeChange(ex("offer"), emailDate, companies, [])).toMatchObject({
      kind: "create_application",
      stage: "offer",
    });
  });

  it("adds recruiter outreach to the wishlist when there's no application yet", () => {
    expect(
      proposeChange(ex("recruiter_outreach", { company: "Initech" }), emailDate, companies, []),
    ).toMatchObject({
      kind: "create_application",
      stage: "wishlist",
      source: "recruiter_inbound",
    });
    expect(
      proposeChange(ex("recruiter_outreach"), emailDate, companies, [app("a", "acme", "applied")]),
    ).toBeNull();
  });

  it("prefers the open application whose role matches best", () => {
    const apps = [
      app("old", "acme", "rejected", "Backend Engineer", 5),
      app("fe", "acme", "applied", "Frontend Engineer", 3),
      app("be", "acme", "applied", "Backend Engineer II", 1),
    ];
    expect(proposeChange(ex("interview_invite"), emailDate, companies, apps)).toMatchObject({
      applicationId: "be",
    });
  });
});
