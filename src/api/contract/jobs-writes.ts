import { z } from "zod";
import {
  APPLICATION_SOURCES,
  APPLICATION_STAGES,
  INTERVIEW_OUTCOMES,
  ROUND_TYPES,
} from "@/core/domain";
import { dateInput, defineOperation, longText } from "./define";
import type { Written } from "./dsa-writes";

const applicationRef = z.string().min(1).describe('Application id, company, or "company role"');
const companyRef = z.string().min(1).describe("Company id or name");
const tier = z.number().int().min(1).max(3).describe("1 = dream, 2 = good, 3 = backup");
const interviewRef = z
  .string()
  .min(1)
  .describe("Interview id, or the company if it has one upcoming");
const storyRef = z.string().min(1).describe("Story id or title");
const time = z.string().describe("HH:MM, 24-hour (empty to clear)");
const money = z.number().int().min(0);

// Companies -------------------------------------------------------------------

export const addCompany = defineOperation<Written & { id: string }>()({
  name: "companies.add",
  summary: "Add a company you're interested in",
  access: "write",
  input: z.strictObject({
    name: z.string().min(1),
    tier,
    website: z.string().optional(),
    notes: longText(z.string()).optional(),
  }),
  cli: {
    command: ["companies", "add"],
    positional: ["name"],
    examples: ["offerloop companies add Datadog --tier 1"],
  },
});

export const updateCompany = defineOperation<Written>()({
  name: "companies.update",
  summary: "Change a company's name, tier, website or notes",
  access: "write",
  input: z.strictObject({
    company: companyRef,
    name: z.string().min(1).optional(),
    tier: tier.optional(),
    website: z.string().optional(),
    notes: longText(z.string()).optional(),
  }),
  cli: { command: ["companies", "update"], positional: ["company"] },
});

export const deleteCompany = defineOperation<Written>()({
  name: "companies.delete",
  summary: "Delete a company (only when it has no applications)",
  access: "destructive",
  input: z.strictObject({ company: companyRef }),
  cli: { command: ["companies", "delete"], positional: ["company"] },
});

// Applications ----------------------------------------------------------------

export const addApplication = defineOperation<Written & { id: string; companyCreated: boolean }>()({
  name: "applications.add",
  summary: "Add an application; the company is created if you don't track it yet",
  access: "write",
  input: z.strictObject({
    company: z.string().min(1).describe("Company name (new or existing) or id"),
    role: z.string().min(1).describe("Job title"),
    source: z.enum(APPLICATION_SOURCES).optional().describe("How you found it (default: other)"),
    stage: z.enum(APPLICATION_STAGES).optional().describe("Where it stands (default: applied)"),
    applied: dateInput().optional().describe("When you applied (default: today, if applied)"),
    followUp: dateInput().optional().describe("When to follow up"),
    url: z.string().optional().describe("Job posting link"),
    notes: longText(z.string()).optional(),
    companyTier: tier.optional().describe("Tier for a new company (default 2)"),
  }),
  cli: {
    command: ["applications", "add"],
    positional: ["company", "role"],
    examples: [
      'offerloop applications add Stripe "Backend Engineer" --source referral --follow-up +7d',
    ],
  },
});

export const updateApplication = defineOperation<Written>()({
  name: "applications.update",
  summary: "Change an application's role, source, stage, dates, link or notes",
  access: "write",
  input: z.strictObject({
    application: applicationRef,
    company: companyRef.optional().describe("Move it to another tracked company"),
    role: z.string().min(1).optional(),
    source: z.enum(APPLICATION_SOURCES).optional(),
    stage: z.enum(APPLICATION_STAGES).optional(),
    applied: dateInput().optional(),
    followUp: dateInput().optional(),
    clearFollowUp: z.boolean().optional().describe("Remove the follow-up date"),
    url: z.string().optional(),
    notes: longText(z.string()).optional(),
  }),
  cli: { command: ["applications", "update"], positional: ["application"] },
});

export const moveApplication = defineOperation<Written>()({
  name: "applications.move",
  summary: "Move an application to another stage",
  access: "write",
  input: z.strictObject({
    application: applicationRef,
    stage: z.enum(APPLICATION_STAGES),
    position: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Place in the board column (default: top)"),
  }),
  cli: {
    command: ["applications", "move"],
    positional: ["application", "stage"],
    examples: ["offerloop applications move stripe onsite"],
  },
});

export const followUp = defineOperation<Written & { nextFollowUpDate: string | null }>()({
  name: "applications.follow-up",
  summary: "Set a follow-up date, or mark the follow-up done (optionally scheduling the next)",
  access: "write",
  input: z.strictObject({
    application: applicationRef,
    on: dateInput().optional().describe("Follow up on this date"),
    done: z.boolean().optional().describe("You followed up (clears it, ticks the plan task)"),
    againInDays: z
      .number()
      .int()
      .min(1)
      .max(365)
      .optional()
      .describe("With --done: next follow-up in N days"),
  }),
  cli: {
    command: ["applications", "follow-up"],
    positional: ["application"],
    examples: [
      "offerloop applications follow-up stripe --on fri",
      "offerloop applications follow-up stripe --done --again-in-days 7",
    ],
  },
});

export const deleteApplication = defineOperation<Written>()({
  name: "applications.delete",
  summary: "Delete an application with its history, interviews and offer",
  access: "destructive",
  input: z.strictObject({ application: applicationRef }),
  cli: { command: ["applications", "delete"], positional: ["application"] },
});

// Contacts --------------------------------------------------------------------

const contactFields = {
  company: z.string().optional().describe("Company name or id (empty for none)"),
  role: z.string().optional(),
  relationship: z.string().optional().describe("e.g. recruiter, referrer, ex-colleague"),
  email: z.string().optional(),
  linkedin: z.string().optional().describe("LinkedIn URL"),
  lastContacted: dateInput().optional(),
  notes: longText(z.string()).optional(),
};

export const addContact = defineOperation<Written & { id: string }>()({
  name: "contacts.add",
  summary: "Add a contact (recruiter, referrer, interviewer…)",
  access: "write",
  input: z.strictObject({ name: z.string().min(1), ...contactFields }),
  cli: {
    command: ["contacts", "add"],
    positional: ["name"],
    examples: ['offerloop contacts add "Priya Shah" --company Stripe --relationship referrer'],
  },
});

export const updateContact = defineOperation<Written>()({
  name: "contacts.update",
  summary: "Change a contact's details",
  access: "write",
  input: z.strictObject({
    contact: z.string().min(1).describe("Contact id or name"),
    name: z.string().min(1).optional(),
    ...contactFields,
  }),
  cli: { command: ["contacts", "update"], positional: ["contact"] },
});

export const contacted = defineOperation<Written>()({
  name: "contacts.contacted",
  summary: "Record that you were in touch with a contact",
  access: "write",
  input: z.strictObject({
    contact: z.string().min(1).describe("Contact id or name"),
    date: dateInput().optional(),
  }),
  cli: { command: ["contacts", "contacted"], positional: ["contact"] },
});

export const deleteContact = defineOperation<Written>()({
  name: "contacts.delete",
  summary: "Delete a contact",
  access: "destructive",
  input: z.strictObject({ contact: z.string().min(1).describe("Contact id or name") }),
  cli: { command: ["contacts", "delete"], positional: ["contact"] },
});

// Interviews ------------------------------------------------------------------

export const addInterview = defineOperation<Written & { id: string }>()({
  name: "interviews.add",
  summary: "Schedule an interview for an application",
  access: "write",
  input: z.strictObject({
    application: applicationRef,
    round: z.enum(ROUND_TYPES).describe("Round type"),
    date: dateInput(),
    time: time.optional(),
    minutes: z.number().int().min(1).max(1440).optional().describe("Duration"),
    patterns: z.array(z.string().min(1)).optional().describe("Patterns to revise (names or ids)"),
    notes: longText(z.string()).optional(),
  }),
  cli: {
    command: ["interviews", "add"],
    positional: ["application"],
    examples: ["offerloop interviews add stripe --round system_design --date fri --time 14:00"],
  },
});

export const updateInterview = defineOperation<Written>()({
  name: "interviews.update",
  summary: "Reschedule an interview, record the outcome or feedback, or change patterns",
  access: "write",
  input: z.strictObject({
    interview: interviewRef,
    round: z.enum(ROUND_TYPES).optional(),
    date: dateInput().optional(),
    time: time.optional(),
    minutes: z.number().int().min(1).max(1440).optional(),
    outcome: z.enum(INTERVIEW_OUTCOMES).optional(),
    feedback: longText(z.string()).optional(),
    patterns: z.array(z.string().min(1)).optional().describe("Replaces the patterns to revise"),
  }),
  cli: {
    command: ["interviews", "update"],
    positional: ["interview"],
    examples: ["offerloop interviews update stripe --outcome passed"],
  },
});

export const deleteInterview = defineOperation<Written>()({
  name: "interviews.delete",
  summary: "Delete an interview and its checklist",
  access: "destructive",
  input: z.strictObject({ interview: interviewRef }),
  cli: { command: ["interviews", "delete"], positional: ["interview"] },
});

export const addChecklistItem = defineOperation<Written & { id: string }>()({
  name: "checklist.add",
  summary: "Add a prep item to an interview's checklist",
  access: "write",
  input: z.strictObject({ interview: interviewRef, text: z.string().min(1) }),
  cli: { command: ["interviews", "checklist", "add"], positional: ["interview", "text"] },
});

export const checkItem = defineOperation<Written>()({
  name: "checklist.done",
  summary: "Tick (or untick) a checklist item",
  access: "write",
  input: z.strictObject({
    item: z.string().min(1).describe("Checklist item id"),
    undo: z.boolean().optional().describe("Untick it"),
  }),
  cli: { command: ["interviews", "checklist", "done"], positional: ["item"] },
});

export const removeChecklistItem = defineOperation<Written>()({
  name: "checklist.remove",
  summary: "Remove a checklist item",
  access: "destructive",
  input: z.strictObject({ item: z.string().min(1).describe("Checklist item id") }),
  cli: { command: ["interviews", "checklist", "remove"], positional: ["item"] },
});

export const linkStories = defineOperation<Written>()({
  name: "interviews.stories",
  summary: "Set which stories you'll use in an interview (replaces the current set)",
  access: "write",
  input: z.strictObject({
    interview: interviewRef,
    stories: z.array(storyRef).describe("Story titles or ids (none to clear)"),
  }),
  cli: { command: ["interviews", "stories"], positional: ["interview", "stories"] },
});

// Stories ---------------------------------------------------------------------

const star = {
  situation: longText(z.string()).optional(),
  task: longText(z.string()).optional(),
  action: longText(z.string()).optional(),
  result: longText(z.string()).optional(),
  tags: z.array(z.string()).optional().describe("Tags, e.g. leadership, conflict"),
};

export const addStory = defineOperation<Written & { id: string }>()({
  name: "stories.add",
  summary: "Add a STAR story",
  access: "write",
  input: z.strictObject({ title: z.string().min(1), ...star }),
  cli: {
    command: ["stories", "add"],
    positional: ["title"],
    examples: [
      'offerloop stories add "Led the billing migration" --situation @situation.md --tags leadership',
    ],
  },
});

export const updateStory = defineOperation<Written>()({
  name: "stories.update",
  summary: "Edit a story (tags given replace the current tags)",
  access: "write",
  input: z.strictObject({ story: storyRef, title: z.string().min(1).optional(), ...star }),
  cli: { command: ["stories", "update"], positional: ["story"] },
});

export const deleteStory = defineOperation<Written>()({
  name: "stories.delete",
  summary: "Delete a story",
  access: "destructive",
  input: z.strictObject({ story: storyRef }),
  cli: { command: ["stories", "delete"], positional: ["story"] },
});

// Mocks -----------------------------------------------------------------------

export const addMock = defineOperation<Written & { id: string }>()({
  name: "mocks.add",
  summary: "Log a mock interview",
  access: "write",
  input: z.strictObject({
    type: z.enum(ROUND_TYPES),
    rating: z.number().int().min(1).max(5),
    date: dateInput().optional().describe("When (default: today)"),
    partner: z.string().optional(),
    feedback: longText(z.string()).optional(),
  }),
  cli: {
    command: ["mocks", "add"],
    examples: ['offerloop mocks add --type behavioral --rating 4 --partner "Sam"'],
  },
});

export const updateMock = defineOperation<Written>()({
  name: "mocks.update",
  summary: "Change a mock interview entry",
  access: "write",
  input: z.strictObject({
    mock: z.string().min(1).describe("Mock id"),
    type: z.enum(ROUND_TYPES).optional(),
    rating: z.number().int().min(1).max(5).optional(),
    date: dateInput().optional(),
    partner: z.string().optional(),
    feedback: longText(z.string()).optional(),
  }),
  cli: { command: ["mocks", "update"], positional: ["mock"] },
});

export const deleteMock = defineOperation<Written>()({
  name: "mocks.delete",
  summary: "Delete a mock interview entry",
  access: "destructive",
  input: z.strictObject({ mock: z.string().min(1).describe("Mock id") }),
  cli: { command: ["mocks", "delete"], positional: ["mock"] },
});

// Offers ----------------------------------------------------------------------

const offerFields = {
  currency: z.string().describe("3-letter code, e.g. USD"),
  base: money.describe("Yearly base salary"),
  bonus: money.optional().describe("Yearly bonus"),
  equity: money.optional().describe("Total equity over the vesting period"),
  vestingYears: z.number().int().min(0).max(10).optional(),
  signOn: money.optional(),
  deadline: dateInput().optional().describe("Decision deadline"),
  notes: longText(z.string()).optional(),
};

export const addOffer = defineOperation<Written & { id: string }>()({
  name: "offers.add",
  summary: "Record an offer for an application",
  access: "write",
  input: z.strictObject({ application: applicationRef, ...offerFields }),
  cli: {
    command: ["offers", "add"],
    positional: ["application"],
    examples: [
      "offerloop offers add stripe --currency USD --base 200000 --equity 400000 --vesting-years 4",
    ],
  },
});

export const updateOffer = defineOperation<Written>()({
  name: "offers.update",
  summary: "Change an offer's numbers, deadline or notes",
  access: "write",
  input: z.strictObject({
    offer: z.string().min(1).describe("Offer id or company"),
    ...offerFields,
    currency: offerFields.currency.optional(),
    base: offerFields.base.optional(),
  }),
  cli: { command: ["offers", "update"], positional: ["offer"] },
});

export const deleteOffer = defineOperation<Written>()({
  name: "offers.delete",
  summary: "Delete an offer",
  access: "destructive",
  input: z.strictObject({ offer: z.string().min(1).describe("Offer id or company") }),
  cli: { command: ["offers", "delete"], positional: ["offer"] },
});

// Email inbox -----------------------------------------------------------------

export const syncInbox = defineOperation<
  Written & { checked: number; suggestions: number; failed: number }
>()({
  name: "inbox.sync",
  summary: "Read new job emails from Gmail and turn them into suggestions",
  access: "write",
  input: z.strictObject({}),
  cli: { command: ["inbox", "sync"] },
});

export const approveSuggestion = defineOperation<Written>()({
  name: "inbox.approve",
  summary: "Apply a suggestion (optionally corrected first)",
  access: "write",
  input: z.strictObject({
    suggestion: z.string().min(1).describe("Suggestion id (see inbox list)"),
    companyId: z
      .string()
      .nullable()
      .optional()
      .describe("Use this existing company (null: create a new one)"),
    companyName: z.string().optional().describe("Name for a new company"),
    newCompanyTier: tier.optional(),
    role: z.string().optional(),
    stage: z.enum(APPLICATION_STAGES).optional(),
    date: dateInput().optional(),
  }),
  cli: { command: ["inbox", "approve"], positional: ["suggestion"] },
});

export const rejectSuggestion = defineOperation<Written>()({
  name: "inbox.reject",
  summary: "Dismiss a suggestion",
  access: "write",
  input: z.strictObject({ suggestion: z.string().min(1).describe("Suggestion id") }),
  cli: { command: ["inbox", "reject"], positional: ["suggestion"] },
});

export const disconnectGmail = defineOperation<Written>()({
  name: "inbox.disconnect",
  summary: "Disconnect Gmail and revoke access (processed emails are kept)",
  access: "destructive",
  input: z.strictObject({}),
  cli: { command: ["inbox", "disconnect"] },
});
