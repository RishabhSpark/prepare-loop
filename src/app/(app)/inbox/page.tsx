import { PageHeader } from "@/components/page-header";
import { getDb } from "@/db/client";
import { getGmailStatus } from "@/db/repos/gmail";
import { hasEncryptionKey } from "@/lib/crypto";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { googleClient } from "@/server/google";
import { GmailCard } from "./gmail-card";

const GMAIL_MESSAGES: Record<string, string> = {
  connected: "Gmail connected.",
  denied: "Gmail access was not granted.",
  invalid_state: "The Gmail connection expired or didn't match. Please try again.",
  failed: "Connecting Gmail failed. Please try again.",
  not_configured: "Email sync isn't configured on this server.",
};

export default async function InboxPage(props: PageProps<"/inbox">) {
  const userId = await requireUserId();
  const params = await props.searchParams;
  const db = getDb();
  const { settings } = loadUserContext(db, userId);
  const status = getGmailStatus(db, userId);
  const notice = typeof params.gmail === "string" ? GMAIL_MESSAGES[params.gmail] : undefined;

  return (
    <>
      <PageHeader
        title="Email inbox"
        description={`Suggestions from job-related email in the last ${settings.gmailLookbackDays} days. Nothing changes until you approve it.`}
      />
      {notice && (
        <p role="status" className="bg-muted mb-4 rounded-lg px-3 py-2 text-sm">
          {notice}
        </p>
      )}
      <GmailCard
        configured={googleClient() !== null && hasEncryptionKey()}
        status={status ? { googleEmail: status.googleEmail } : null}
        lastSynced={
          status?.lastSyncedAt
            ? new Intl.DateTimeFormat("en", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: settings.timeZone,
              }).format(status.lastSyncedAt)
            : null
        }
      />
    </>
  );
}
