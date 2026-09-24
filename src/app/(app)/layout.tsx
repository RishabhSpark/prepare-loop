import { CommandHint, CommandPalette } from "@/components/shell/command-palette";
import { Sidebar } from "@/components/shell/sidebar";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { UserMenu } from "@/components/shell/user-menu";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { todayFor } from "@/core/dates";
import { countDueFollowUps } from "@/db/repos/applications";
import { countPendingSuggestions } from "@/db/repos/email";
import { countDue } from "@/db/repos/problems";
import { getSettings } from "@/db/repos/settings";
import { currentUser, requireUserId } from "@/lib/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const userId = await requireUserId();
  const db = getDb();
  const settings = getSettings(db, userId);
  if (!settings) redirect("/onboarding");
  const today = todayFor(settings.timeZone, new Date());
  const dueCount = countDue(db, userId, today);
  const followUpCount = countDueFollowUps(db, userId, today);
  const user = await currentUser();

  return (
    <div className="flex min-h-screen">
      <Sidebar
        counts={{
          "/revision": dueCount,
          "/applications": followUpCount,
          "/inbox": countPendingSuggestions(db, userId),
        }}
        footer={
          <div className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <UserMenu name={user?.name ?? null} email={user?.email ?? null} />
            </div>
            <ThemeToggle />
          </div>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center justify-end gap-2 border-b px-4 md:px-8">
          <span className="text-muted-foreground text-xs">Command palette</span>
          <CommandHint />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8">{children}</main>
      </div>
      <CommandPalette />
    </div>
  );
}
