import { eq } from "drizzle-orm";
import type { Db } from "./client";
import { createApplication, moveApplication } from "./repos/applications";
import { logAttempt } from "./repos/attempts";
import { createCompany } from "./repos/companies";
import { createContact } from "./repos/contacts";
import { addSuggestion, recordMessage } from "./repos/email";
import { addChecklistItem, createInterview } from "./repos/interviews";
import { addListItem, createList } from "./repos/lists";
import { createMock } from "./repos/mocks";
import { createOffer } from "./repos/offers";
import { createPattern } from "./repos/patterns";
import { getOrCreatePlan, setPlanItemStatus } from "./repos/plans";
import { createProblem } from "./repos/problems";
import { completeOnboarding, getSettings } from "./repos/settings";
import { createConcept, reviewConcept } from "./repos/sd-concepts";
import { createPractice } from "./repos/sd-practices";
import { createSdQuestion } from "./repos/sd-questions";
import { createStory, setInterviewStories } from "./repos/stories";
import { saveReflection } from "./repos/weekly-reviews";
import { problemListItems } from "./schema";

/**
 * Fills one user's account with at least one row in every table and returns the ids.
 * Shared by the backup tests and the API isolation tests.
 */
export type SeededIds = Awaited<ReturnType<typeof seedUserData>>;

export async function seedUserData(db: Db, userId: string, today = "2026-09-24") {
  await completeOnboarding(db, userId, {
    timeZone: "UTC",
    targetDate: "2026-10-10",
    minutesByWeekday: [0, 60, 60, 60, 60, 60, 120],
    dailyNewProblemGoal: 2,
  });
  const settings = (await getSettings(db, userId))!;
  const ctx = { today, config: settings };
  const tp = await createPattern(db, userId, "Two Pointers");
  const dp = await createPattern(db, userId, "DP");
  const a = await createProblem(db, userId, {
    title: "Two Sum",
    url: "https://example.com/1",
    difficulty: "easy",
    patternIds: [tp.id],
  });
  const b = await createProblem(db, userId, {
    title: "Coin Change",
    url: "",
    difficulty: "medium",
    patternIds: [dp.id, tp.id],
  });
  const list = await createList(db, userId, { title: "My drills", visibility: "public" });
  await addListItem(db, userId, list.id, {
    title: "Two Sum",
    url: "https://leetcode.com/problems/two-sum/",
    difficulty: "easy",
    topic: "Arrays",
  });
  // Clean solves with a final 14-day gap: mastered on the last one.
  let attemptId = "";
  for (const d of ["2026-09-01", "2026-09-04", "2026-09-10", "2026-09-24"]) {
    attemptId = (await logAttempt(db, userId, a.id, { date: d, result: "clean", minutes: 10 }, ctx))
      .id;
  }
  const c = await createConcept(db, userId, {
    name: "Caching",
    category: "storage",
    confidence: 2,
    resourceLinks: ["https://example.com/c"],
  });
  await reviewConcept(db, userId, c.id, { date: today, confidence: 3 });
  const practice = await createPractice(
    db,
    userId,
    { problemName: "URL shortener", date: today, selfRating: 3, missed: "analytics" },
    today,
  );
  const question = await createSdQuestion(db, userId, {
    name: "Design a coupon system",
    difficulty: "medium",
  });
  const acme = await createCompany(db, userId, {
    name: "Acme",
    tier: 1,
    website: "https://acme.example",
  });
  const initech = await createCompany(db, userId, { name: "Initech", tier: 3 });
  const app = await createApplication(
    db,
    userId,
    { companyId: acme.id, role: "SWE", source: "referral", stage: "wishlist" },
    today,
  );
  await moveApplication(db, userId, app.id, "applied", 0, today);
  const priya = await createContact(db, userId, {
    name: "Priya",
    companyId: acme.id,
    email: "p@acme.example",
  });
  await createContact(db, userId, { name: "No company" });
  const iv = await createInterview(db, userId, {
    applicationId: app.id,
    roundType: "dsa",
    scheduledDate: "2026-09-26",
    patternIds: [tp.id],
  });
  const checklistItem = await addChecklistItem(db, userId, iv.id, "Redo graphs");
  const story = await createStory(db, userId, {
    title: "Led migration",
    action: "dual writes",
    tags: ["leadership"],
  });
  await setInterviewStories(db, userId, iv.id, [story.id]);
  const mock = await createMock(db, userId, { date: today, type: "behavioral", rating: 4 }, today);
  const offer = await createOffer(db, userId, {
    applicationId: app.id,
    currency: "USD",
    base: 100000,
    equityTotal: 40000,
    equityVestingYears: 4,
  });
  const email = await recordMessage(db, userId, {
    gmailMessageId: `msg-${userId}`,
    receivedDate: today,
    sender: "jobs@globex.example",
    subject: "Thanks for applying to Globex",
    snippet: "We received your application",
    parseStatus: "parsed",
  });
  const suggestion = (await addSuggestion(db, userId, email.id, {
    kind: "create_application",
    companyId: null,
    companyName: "Globex",
    role: "SRE",
    stage: "applied",
    source: "job_board",
    date: today,
  }))!;
  const plan = await getOrCreatePlan(db, userId, settings, today);
  if (plan.items[0]) await setPlanItemStatus(db, userId, plan.items[0].id, "done", 20);
  await saveReflection(db, userId, today, { wentWell: "Consistent" });
  return {
    problemId: a.id,
    attemptId,
    listId: list.id,
    listItemId: (
      await db
        .select({ id: problemListItems.id })
        .from(problemListItems)
        .where(eq(problemListItems.listId, list.id))
    )[0]!.id,
    otherProblemId: b.id,
    patternId: tp.id,
    otherPatternId: dp.id,
    conceptId: c.id,
    practiceId: practice.id,
    questionId: question.id,
    companyId: acme.id,
    otherCompanyId: initech.id,
    applicationId: app.id,
    contactId: priya.id,
    interviewId: iv.id,
    checklistItemId: checklistItem.id,
    storyId: story.id,
    mockId: mock.id,
    offerId: offer.id,
    suggestionId: suggestion.id,
    planItemId: plan.items[0]?.id ?? null,
  };
}
