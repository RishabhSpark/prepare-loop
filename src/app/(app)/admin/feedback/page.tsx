import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getDb } from "@/db/client";
import { listAllFeedback } from "@/db/repos/feedback";
import { FEEDBACK_KINDS, FEEDBACK_STATUSES } from "@/db/schema/shared";
import { isAdminEmail } from "@/lib/admin";
import { FEEDBACK_STATUS_LABELS } from "@/lib/feedback-labels";
import { currentUser, requireUserId } from "@/lib/session";
import { FeedbackRow } from "./feedback-row";

export const metadata = { title: "Feedback inbox" };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default async function AdminFeedbackPage(props: PageProps<"/admin/feedback">) {
  await requireUserId();
  // Everyone else gets a plain 404, as if the page didn't exist.
  if (!isAdminEmail((await currentUser())?.email)) notFound();

  const params = await props.searchParams;
  const kind = FEEDBACK_KINDS.find((k) => k === one(params.kind));
  const status = FEEDBACK_STATUSES.find((s) => s === one(params.status));
  const items = await listAllFeedback(await getDb(), { kind, status });

  const link = (label: string, next: { kind?: string; status?: string }, active: boolean) => {
    const q = new URLSearchParams();
    if (next.kind) q.set("kind", next.kind);
    if (next.status) q.set("status", next.status);
    return (
      <Link
        key={label}
        href={`/admin/feedback${q.size ? `?${q}` : ""}`}
        aria-current={active ? "page" : undefined}
        className={active ? "font-semibold underline" : "text-muted-foreground hover:underline"}
      >
        {label}
      </Link>
    );
  };

  return (
    <>
      <PageHeader
        title="Feedback inbox"
        description="Every bug report and feature request. Set a status and reply; the sender sees both."
      />
      <div className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {link("All", {}, !kind && !status)}
        {FEEDBACK_KINDS.map((k) =>
          link(k === "bug" ? "Bugs" : "Features", { kind: k }, kind === k),
        )}
        {FEEDBACK_STATUSES.map((s) => link(FEEDBACK_STATUS_LABELS[s], { status: s }, status === s))}
      </div>
      {items.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nothing here.</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {items.map((f) => (
            <FeedbackRow
              key={f.id}
              item={{
                id: f.id,
                kind: f.kind,
                title: f.title,
                body: f.body,
                status: f.status,
                adminNote: f.adminNote,
                appVersion: f.appVersion,
                page: f.page,
                createdAt: f.createdAt.toISOString(),
                author: f.authorName ?? f.authorEmail ?? "unknown",
              }}
            />
          ))}
        </ul>
      )}
    </>
  );
}
