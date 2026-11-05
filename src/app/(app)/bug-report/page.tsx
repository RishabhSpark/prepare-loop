import { PageHeader } from "@/components/page-header";
import { getDb } from "@/db/client";
import { listOwnFeedback } from "@/db/repos/feedback";
import { requireUserId } from "@/lib/session";
import { FeedbackForm } from "../feedback/feedback-form";
import { YourFeedback } from "../feedback/your-feedback";

export const metadata = { title: "Report a bug" };

export default async function BugReportPage() {
  const userId = await requireUserId();
  const items = await listOwnFeedback(await getDb(), userId, "bug");
  return (
    <>
      <PageHeader title="Report a bug" description="Help us fix what's broken." />
      <div className="flex max-w-2xl flex-col gap-6">
        <FeedbackForm kind="bug" />
        <YourFeedback items={items} empty="You haven't reported any bugs." />
      </div>
    </>
  );
}
