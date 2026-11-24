import { CommandButton, CommandPalette } from "@/components/shell/command-palette";
import { BrandName } from "@/components/brand";
import { LegalLinks } from "@/components/legal";
import { MobileNav } from "@/components/shell/mobile-nav";
import { Shortcuts } from "@/components/shell/shortcuts";
import { Sidebar } from "@/components/shell/sidebar";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { UserMenu } from "@/components/shell/user-menu";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { todayFor } from "@/core/dates";
import { countDueFollowUps } from "@/db/repos/applications";
import { countDue } from "@/db/repos/problems";
import { getSettings } from "@/db/repos/settings";
import { currentUser, requireUserId } from "@/lib/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const userId = await requireUserId();
  const db = await getDb();
  const settings = await getSettings(db, userId);
  if (!settings) redirect("/onboarding");
  const today = todayFor(settings.timeZone, new Date());
  const dueCount = await countDue(db, userId, today);
  const followUpCount = await countDueFollowUps(db, userId, today);
  const user = await currentUser();

  const counts = {
    "/revision": dueCount,
    "/applications": followUpCount,
  };
  const footer = (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <UserMenu name={user?.name ?? null} email={user?.email ?? null} />
        </div>
        <ThemeToggle />
      </div>
      <div className="text-muted-foreground flex items-center gap-3 px-2 text-xs">
        <LegalLinks className="flex gap-3" />
        <Link
          href="/releases"
          className="hover:text-foreground ml-auto underline-offset-4 hover:underline"
          title="Release notes"
        >
          v{process.env.NEXT_PUBLIC_APP_VERSION}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      <a
        href="#main"
        className="bg-background focus:ring-ring sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:ring-2"
      >
        Skip to content
      </a>
      <Sidebar counts={counts} footer={footer} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-background/95 sticky top-0 z-30 flex h-12 items-center gap-2 border-b px-4 backdrop-blur md:justify-end md:px-8">
          <MobileNav counts={counts} footer={footer} />
          <Link href="/today" className="md:hidden">
            <BrandName />
          </Link>
          <div className="ml-auto md:ml-0">
            <CommandButton />
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 p-4 outline-none md:p-8"
        >
          {children}
        </main>
      </div>
      <CommandPalette />
      <Shortcuts />
    </div>
  );
}
