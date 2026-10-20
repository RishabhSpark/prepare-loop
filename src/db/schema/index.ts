import { DIALECT } from "../dialect";
import * as pg from "./pg";
import * as sqlite from "./sqlite";

export * from "./shared";

/**
 * The active dialect's tables. Both schemas have the same columns and JS value types, so
 * the tables are typed as the Postgres ones and queries are written once for both.
 */
const s = (DIALECT === "pg" ? pg : sqlite) as unknown as typeof pg;

export const users = s.users;
export const accounts = s.accounts;
export const sessions = s.sessions;
export const verificationTokens = s.verificationTokens;
export const userSettings = s.userSettings;
export const patterns = s.patterns;
export const problems = s.problems;
export const problemPatterns = s.problemPatterns;
export const attempts = s.attempts;
export const problemLists = s.problemLists;
export const problemListItems = s.problemListItems;
export const listFollows = s.listFollows;
export const problemListOrigins = s.problemListOrigins;
export const sdConcepts = s.sdConcepts;
export const sdConceptReviews = s.sdConceptReviews;
export const sdPractices = s.sdPractices;
export const companies = s.companies;
export const applications = s.applications;
export const applicationStageEvents = s.applicationStageEvents;
export const contacts = s.contacts;
export const interviews = s.interviews;
export const interviewChecklistItems = s.interviewChecklistItems;
export const interviewPatterns = s.interviewPatterns;
export const dailyPlans = s.dailyPlans;
export const dailyPlanItems = s.dailyPlanItems;
export const weeklyReviews = s.weeklyReviews;
export const stories = s.stories;
export const tags = s.tags;
export const storyTags = s.storyTags;
export const interviewStories = s.interviewStories;
export const mockInterviews = s.mockInterviews;
export const offers = s.offers;
export const gmailConnections = s.gmailConnections;
export const emailMessages = s.emailMessages;
export const emailSuggestions = s.emailSuggestions;
export const apiTokens = s.apiTokens;
export const deviceCodes = s.deviceCodes;
export const sdQuestions = s.sdQuestions;
