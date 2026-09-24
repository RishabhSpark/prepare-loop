import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listCompanies } from "@/db/repos/companies";
import { listPendingSuggestions, listRecentMessages } from "@/db/repos/email";
import { describeChange } from "@/lib/suggestion-text";
import { llmConfig } from "@/server/llm";
import { getDb } from "@/db/client";
import { getGmailStatus } from "@/db/repos/gmail";
import { hasEncryptionKey } from "@/lib/crypto";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { googleClient } from "@/server/google";
import { GmailCard } from "./gmail-card";
import { SyncButton, Suggestions } from "./suggestions";

export const metadata = { title: "Email inbox" };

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
  const db = await getDb();
  const { settings } = await loadUserContext(db, userId);
  const status = await getGmailStatus(db, userId);
  const notice = typeof params.gmail === "string" ? GMAIL_MESSAGES[params.gmail] : undefined;
  const suggestions = await listPendingSuggestions(db, userId);
  const recent = await listRecentMessages(db, userId, 30);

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
      >
        {llmConfig() ? (
          <SyncButton />
        ) : (
          <span className="text-muted-foreground text-xs">
            Set LLM_BASE_URL, LLM_API_KEY and LLM_MODEL to read emails.
          </span>
        )}
      </GmailCard>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Suggestions ({suggestions.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Suggestions
            companies={(await listCompanies(db, userId)).map((c) => ({ id: c.id, name: c.name }))}
            suggestions={suggestions.map((s) => ({
              id: s.id,
              description: describeChange(s.proposed),
              proposed: s.proposed,
              email: s.email,
            }))}
          />
        </CardContent>
      </Card>

      {recent.length > 0 && (
        <details className="mt-6">
          <summary className="text-muted-foreground cursor-pointer text-sm">
            Recently checked emails ({recent.length})
          </summary>
          <ul className="mt-2 divide-y rounded-xl border text-sm">
            {recent.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <span className="text-muted-foreground w-24 tabular-nums">{m.receivedDate}</span>
                <span className="min-w-0 flex-1 truncate">{m.subject}</span>
                <Badge variant={m.parseStatus === "failed" ? "destructive" : "outline"}>
                  {m.parseStatus === "parsed"
                    ? (m.extracted?.eventType.replaceAll("_", " ") ?? "parsed")
                    : m.parseStatus === "failed"
                      ? "couldn't read"
                      : "not job related"}
                </Badge>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
