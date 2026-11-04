import { PageHeader } from "@/components/page-header";
import { getDb } from "@/db/client";
import { listOwnFeedback } from "@/db/repos/feedback";
import { requireUserId } from "@/lib/session";
import { FeedbackForm } from "../feedback/feedback-form";
import { YourFeedback } from "../feedback/your-feedback";

export const metadata = { title: "Request a feature" };

export default async function FeatureRequestsPage() {
  const userId = await requireUserId();
  const items = await listOwnFeedback(await getDb(), userId, "feature");
  return (
    <>
      <PageHeader title="Request a feature" description="Tell us what would make this better." />
      <div className="flex max-w-2xl flex-col gap-6">
        <FeedbackForm kind="feature" />
        <YourFeedback items={items} empty="You haven't requested any features." />
      </div>
    </>
  );
}
