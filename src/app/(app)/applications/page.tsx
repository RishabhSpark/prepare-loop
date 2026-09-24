import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { TabsNav } from "@/components/tabs-nav";
import { UrlSelect } from "@/components/url-select";
import { diffDays } from "@/core/dates";
import { APPLICATION_STAGES, type ApplicationStage } from "@/core/domain";
import { dueFollowUps } from "@/core/pipeline";
import { getDb } from "@/db/client";
import { countApplicationsByCompany, listApplications } from "@/db/repos/applications";
import { listCompanies } from "@/db/repos/companies";
import { listContacts } from "@/db/repos/contacts";
import { STAGE_LABELS } from "@/lib/pipeline-labels";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { AddApplication } from "./add-application";
import { ApplicationsTable } from "./applications-table";
import { Board } from "./board";
import { Companies } from "./companies";
import { Contacts } from "./contacts";
import { FollowUps } from "./follow-ups";

export const metadata = { title: "Applications" };

const TABS = ["board", "table", "companies", "contacts"] as const;
type Tab = (typeof TABS)[number];

export default async function ApplicationsPage(props: PageProps<"/applications">) {
  const userId = await requireUserId();
  const params = await props.searchParams;
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  const tab: Tab = TABS.includes(params.tab as Tab) ? (params.tab as Tab) : "board";
  const companies = await listCompanies(db, userId);
  const companyOptions = companies.map((c) => ({ id: c.id, name: c.name }));
  const applications = tab === "board" || tab === "table" ? await listApplications(db, userId) : [];

  const boardCards = applications.map((a) => ({
    id: a.id,
    stage: a.stage,
    companyName: a.companyName,
    companyTier: a.companyTier,
    role: a.role,
    appliedDate: a.appliedDate,
    nextFollowUpDate: a.nextFollowUpDate,
  }));

  const stageFilter = APPLICATION_STAGES.includes(params.stage as ApplicationStage)
    ? (params.stage as ApplicationStage)
    : null;
  const companyFilter = typeof params.company === "string" ? params.company : null;

  return (
    <>
      <PageHeader
        title="Applications"
        description="Your pipeline, companies and contacts."
        actions={
          (tab === "board" || tab === "table") && <AddApplication companies={companyOptions} />
        }
      />
      <TabsNav
        active={tab}
        tabs={[
          { key: "board", label: "Board", href: "/applications" },
          { key: "table", label: "Table", href: "/applications?tab=table" },
          { key: "companies", label: "Companies", href: "/applications?tab=companies" },
          { key: "contacts", label: "Contacts", href: "/applications?tab=contacts" },
        ]}
      />
      {(tab === "board" || tab === "table") && (
        <FollowUps
          items={dueFollowUps(applications, today).map((a) => {
            const overdue = diffDays(a.nextFollowUpDate!, today);
            return {
              id: a.id,
              companyName: a.companyName,
              role: a.role,
              stageLabel: STAGE_LABELS[a.stage],
              dueLabel:
                overdue === 0 ? "due today" : `${overdue} day${overdue === 1 ? "" : "s"} overdue`,
            };
          })}
        />
      )}
      {tab === "board" &&
        (applications.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">
            No applications yet. Add one — including companies still on your wishlist.
          </p>
        ) : (
          <Board key={JSON.stringify(boardCards)} today={today} cards={boardCards} />
        ))}
      {tab === "table" && (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            <Suspense>
              <UrlSelect
                param="stage"
                label="Filter by stage"
                options={[
                  { value: "", label: "All stages" },
                  ...APPLICATION_STAGES.map((s) => ({ value: s, label: STAGE_LABELS[s] })),
                ]}
              />
              <UrlSelect
                param="company"
                label="Filter by company"
                options={[
                  { value: "", label: "All companies" },
                  ...companyOptions.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </Suspense>
          </div>
          <ApplicationsTable
            today={today}
            applications={applications
              .filter((a) => !stageFilter || a.stage === stageFilter)
              .filter((a) => !companyFilter || a.companyId === companyFilter)
              .sort((a, b) => (b.appliedDate ?? "").localeCompare(a.appliedDate ?? ""))}
          />
        </>
      )}
      {tab === "companies" && (
        <Companies
          companies={await (async () => {
            const counts = await countApplicationsByCompany(db, userId);
            return companies.map((c) => ({
              id: c.id,
              name: c.name,
              tier: c.tier,
              website: c.website,
              notes: c.notes,
              applicationCount: counts.get(c.id) ?? 0,
            }));
          })()}
        />
      )}
      {tab === "contacts" && (
        <Contacts companies={companyOptions} contacts={await listContacts(db, userId)} />
      )}
    </>
  );
}
