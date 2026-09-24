import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { TabsNav } from "@/components/tabs-nav";
import { UrlSelect } from "@/components/url-select";
import { conceptReviewOrder, daysSince } from "@/core/system-design";
import { getDb } from "@/db/client";
import { listConceptCategories, listConcepts } from "@/db/repos/sd-concepts";
import { listPractices } from "@/db/repos/sd-practices";
import { CONCEPT_SORTS, type ConceptSort } from "@/lib/sd-form";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { ImportPresets } from "@/components/presets/import-presets";
import { Concepts } from "./concepts";
import { importSdConceptsAction } from "./preset-actions";
import { QuestionBank, type BankQuestion } from "./question-bank";
import { runAs } from "@/api/server/run";
import { listSdQuestions } from "@/db/repos/sd-questions";
import { PracticeLog } from "./practice-log";

export const metadata = { title: "System design" };

function reviewedLabel(date: string | null, today: string) {
  const d = daysSince(date, today);
  if (d === null) return "never";
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  return `${d} days ago`;
}

export default async function SystemDesignPage(props: PageProps<"/system-design">) {
  const userId = await requireUserId();
  const params = await props.searchParams;
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  const tab =
    params.tab === "practice" ? "practice" : params.tab === "questions" ? "questions" : "concepts";
  const prefill = typeof params.problem === "string" ? params.problem : undefined;

  const sort: ConceptSort = CONCEPT_SORTS.includes(params.sort as ConceptSort)
    ? (params.sort as ConceptSort)
    : "confidence";
  const category = typeof params.category === "string" ? params.category : "";
  const categories = await listConceptCategories(db, userId);
  let concepts = (await listConcepts(db, userId)).filter(
    (c) => !category || c.category === category,
  );
  if (sort === "confidence") concepts = conceptReviewOrder(concepts);
  if (sort === "reviewed") {
    concepts = [...concepts].sort((a, b) =>
      (a.lastReviewedDate ?? "") < (b.lastReviewedDate ?? "")
        ? -1
        : a.lastReviewedDate === b.lastReviewedDate
          ? 0
          : 1,
    );
  }

  const practiceRows = await listPractices(db, userId);
  const questions = tab === "questions" ? await bankQuestions(userId) : [];

  return (
    <>
      <PageHeader
        title="System design"
        description="Concepts to be confident about, and a log of design practice."
      />
      <TabsNav
        active={tab}
        tabs={[
          { key: "concepts", label: "Concepts", href: "/system-design" },
          { key: "questions", label: "Question bank", href: "/system-design?tab=questions" },
          { key: "practice", label: "Practice log", href: "/system-design?tab=practice" },
        ]}
      />
      {tab === "concepts" ? (
        <>
          <div className="mb-4">
            <ImportPresets
              title="Import starter concepts"
              items={[
                {
                  id: "starter",
                  label: "Core system design concepts",
                  description: "44 topics from fundamentals to reliability, added at confidence 1.",
                },
              ]}
              action={importSdConceptsAction}
            />
          </div>
          <Concepts
            toolbar={
              <Suspense>
                <UrlSelect
                  param="sort"
                  label="Sort concepts"
                  options={[
                    { value: "", label: "Needs review first" },
                    { value: "reviewed", label: "Least recently reviewed" },
                    { value: "name", label: "Name" },
                  ]}
                />
                {categories.length > 0 && (
                  <UrlSelect
                    param="category"
                    label="Filter by category"
                    options={[
                      { value: "", label: "All categories" },
                      ...categories.map((c) => ({ value: c, label: c })),
                    ]}
                  />
                )}
              </Suspense>
            }
            categories={categories}
            concepts={concepts.map((c) => ({
              id: c.id,
              name: c.name,
              category: c.category,
              confidence: c.confidence,
              notes: c.notes,
              resourceLinks: c.resourceLinks,
              lastReviewedLabel: reviewedLabel(c.lastReviewedDate, today),
            }))}
          />
        </>
      ) : tab === "questions" ? (
        <QuestionBank questions={questions} />
      ) : (
        <PracticeLog
          today={today}
          prefill={prefill}
          practices={practiceRows.map((p) => ({
            id: p.id,
            problemName: p.problemName,
            date: p.date,
            selfRating: p.selfRating,
            missed: p.missed,
            notes: p.notes,
          }))}
        />
      )}
    </>
  );
}

/** The bank as the API sees it, plus notes for editing your own questions. */
async function bankQuestions(userId: string): Promise<BankQuestion[]> {
  const bank = await runAs(userId, "questions.list", {});
  const notes = new Map((await listSdQuestions(await getDb(), userId)).map((q) => [q.id, q.notes]));
  return bank.map((q) => ({ ...q, notes: q.id ? notes.get(q.id) : undefined }));
}
