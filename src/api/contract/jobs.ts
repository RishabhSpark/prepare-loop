import { z } from "zod";
import { APPLICATION_STAGES } from "@/core/domain";
import type { OfferTotals } from "@/core/offers";
import type { ApplicationWithCompany, StageEvent } from "@/db/repos/applications";
import type { Company } from "@/db/repos/companies";
import type { ContactWithCompany } from "@/db/repos/contacts";
import type { SuggestionWithEmail } from "@/db/repos/email";
import type { InterviewDetail, InterviewSummary } from "@/db/repos/interviews";
import type { MockInterview } from "@/db/repos/mocks";
import type { Offer } from "@/db/repos/offers";
import type { Story } from "@/db/repos/stories";
import { defineOperation } from "./define";

const applicationRef = z
  .string()
  .min(1)
  .describe('Application id, company name, or "company role"');
const companyRef = z.string().min(1).describe("Company id or name");

export type OfferWithTotals = Offer & OfferTotals & { bestAnnual: boolean; bestFirstYear: boolean };

export const listApplications = defineOperation<ApplicationWithCompany[]>()({
  name: "applications.list",
  summary: "Your applications, by stage",
  access: "read",
  input: z.strictObject({
    stage: z.enum(APPLICATION_STAGES).optional().describe("Only this stage"),
    company: z.string().optional().describe("Only this company (name or id)"),
  }),
  cli: {
    command: ["applications", "list"],
    examples: ["offerloop applications list --stage onsite"],
  },
});

export const showApplication = defineOperation<{
  application: ApplicationWithCompany;
  history: StageEvent[];
  interviews: InterviewSummary[];
  offer: OfferWithTotals | null;
  contacts: ContactWithCompany[];
}>()({
  name: "applications.show",
  summary: "An application with its stage history, interviews, offer and company contacts",
  access: "read",
  input: z.strictObject({ application: applicationRef }),
  cli: {
    command: ["applications", "show"],
    positional: ["application"],
    examples: ["offerloop applications show stripe"],
  },
});

export const listCompanies = defineOperation<(Company & { applicationCount: number })[]>()({
  name: "companies.list",
  summary: "Companies you track, with how many applications each",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["companies", "list"] },
});

export const showCompany = defineOperation<{
  company: Company;
  applications: ApplicationWithCompany[];
  contacts: ContactWithCompany[];
}>()({
  name: "companies.show",
  summary: "A company with its applications and contacts",
  access: "read",
  input: z.strictObject({ company: companyRef }),
  cli: { command: ["companies", "show"], positional: ["company"] },
});

export const listContacts = defineOperation<ContactWithCompany[]>()({
  name: "contacts.list",
  summary: "Your contacts (recruiters, referrers, interviewers)",
  access: "read",
  input: z.strictObject({
    company: z.string().optional().describe("Only contacts at this company"),
  }),
  cli: { command: ["contacts", "list"] },
});

export const listInterviews = defineOperation<InterviewSummary[]>()({
  name: "interviews.list",
  summary: "Your interviews, soonest first",
  access: "read",
  input: z.strictObject({
    upcoming: z
      .boolean()
      .optional()
      .describe("Only interviews today or later that haven't happened"),
    application: z.string().optional().describe("Only interviews for this application"),
  }),
  cli: { command: ["interviews", "list"], examples: ["offerloop interviews list --upcoming"] },
});

export const showInterview = defineOperation<InterviewDetail & { stories: Story[] }>()({
  name: "interviews.show",
  summary: "An interview with its prep checklist, patterns to revise and linked stories",
  access: "read",
  input: z.strictObject({
    interview: z
      .string()
      .min(1)
      .describe("Interview id, or the company (if it has one upcoming interview)"),
  }),
  cli: { command: ["interviews", "show"], positional: ["interview"] },
});

export const listStories = defineOperation<Story[]>()({
  name: "stories.list",
  summary: "Your STAR stories",
  access: "read",
  input: z.strictObject({
    tag: z.string().optional().describe("Only stories with this tag"),
    search: z.string().optional().describe("Text in any part of the story"),
  }),
  cli: { command: ["stories", "list"] },
});

export const showStory = defineOperation<Story & { interviews: InterviewSummary[] }>()({
  name: "stories.show",
  summary: "A story in full, and the interviews it's linked to",
  access: "read",
  input: z.strictObject({ story: z.string().min(1).describe("Story id or title") }),
  cli: { command: ["stories", "show"], positional: ["story"] },
});

export const listTags = defineOperation<{ name: string; count: number }[]>()({
  name: "stories.tags",
  summary: "Story tags in use, with counts",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["stories", "tags"] },
});

export const listMocks = defineOperation<MockInterview[]>()({
  name: "mocks.list",
  summary: "Your mock interviews, newest first",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["mocks", "list"] },
});

export const listOffers = defineOperation<OfferWithTotals[]>()({
  name: "offers.list",
  summary: "Your offers with yearly and first-year totals (best marked when currencies match)",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["offers", "list"] },
});

export const listSuggestions = defineOperation<SuggestionWithEmail[]>()({
  name: "inbox.list",
  summary: "Changes suggested from your job emails, waiting for approval",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["inbox", "list"] },
});

export const inboxStatus = defineOperation<{
  connected: boolean;
  googleEmail: string | null;
  lastSyncedAt: string | null;
  pendingSuggestions: number;
}>()({
  name: "inbox.status",
  summary: "Whether Gmail is connected, when it last synced, and how many suggestions wait",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["inbox", "status"] },
});
