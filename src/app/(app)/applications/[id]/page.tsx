import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { todayFor } from "@/core/dates";
import { getDb } from "@/db/client";
import { getApplication, listStageEvents } from "@/db/repos/applications";
import { listCompanies } from "@/db/repos/companies";
import { listContacts } from "@/db/repos/contacts";
import { listInterviews } from "@/db/repos/interviews";
import { listPatterns } from "@/db/repos/patterns";
import { InterviewList } from "@/components/interview-list";
import { AddInterview } from "../../interviews/add-interview";
import { STAGE_LABELS } from "@/lib/pipeline-labels";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { Contacts } from "../contacts";
import { EditApplication } from "./edit-application";

export const metadata = { title: "Application" };

export default async function ApplicationPage(props: PageProps<"/applications/[id]">) {
  const userId = await requireUserId();
  const { id } = await props.params;
  const db = await getDb();
  const { settings, today } = await loadUserContext(db, userId);
  const app = await getApplication(db, userId, id);
  if (!app) notFound();
  const events = await listStageEvents(db, userId, id);
  const companies = (await listCompanies(db, userId)).map((c) => ({ id: c.id, name: c.name }));
  const time = (d: Date) =>
    `${todayFor(settings.timeZone, d)} ${new Intl.DateTimeFormat("en-GB", {
      timeZone: settings.timeZone,
      hour: "2-digit",
      minute: "2-digit",
    }).format(d)}`;

  return (
    <>
      <Link
        href="/applications"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> Applications
      </Link>
      <PageHeader
        title={`${app.companyName} — ${app.role}`}
        actions={
          <>
            <Badge variant="secondary">{STAGE_LABELS[app.stage]}</Badge>
            {app.jobUrl && (
              <a
                href={app.jobUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
              >
                Job posting <ExternalLink className="size-3.5" />
              </a>
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <EditApplication
              id={app.id}
              companies={companies}
              values={{
                companyId: app.companyId,
                role: app.role,
                source: app.source,
                stage: app.stage,
                appliedDate: app.appliedDate,
                nextFollowUpDate: app.nextFollowUpDate,
                jobUrl: app.jobUrl,
                notes: app.notes,
              }}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Stage history</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="border-muted relative ml-2 border-l">
              {events.map((e) => (
                <li key={e.id} className="mb-4 ml-4">
                  <span className="bg-primary absolute -left-1.5 mt-1.5 size-3 rounded-full" />
                  <p className="text-sm font-medium">
                    {e.fromStage
                      ? `${STAGE_LABELS[e.fromStage]} → ${STAGE_LABELS[e.toStage]}`
                      : `Added as ${STAGE_LABELS[e.toStage]}`}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {time(e.at)}
                    {e.source !== "manual" &&
                      ` · ${e.source === "email_suggestion" ? "from email" : "imported"}`}
                  </p>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Interviews</CardTitle>
          <AddInterview
            size="sm"
            today={today}
            defaultApplicationId={app.id}
            applications={[{ id: app.id, label: `${app.companyName} — ${app.role}` }]}
            patterns={(await listPatterns(db, userId)).map(({ id, name }) => ({ id, name }))}
          />
        </CardHeader>
        <CardContent>
          <InterviewList
            showCompany={false}
            interviews={await listInterviews(db, userId, { applicationId: app.id })}
            empty="No interviews scheduled yet."
          />
        </CardContent>
      </Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Contacts at {app.companyName}</CardTitle>
        </CardHeader>
        <CardContent>
          <Contacts
            compact
            companies={companies}
            defaultCompanyId={app.companyId}
            contacts={await listContacts(db, userId, { companyId: app.companyId })}
          />
        </CardContent>
      </Card>
    </>
  );
}
