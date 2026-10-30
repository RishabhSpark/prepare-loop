import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getDb } from "@/db/client";
import { listApiTokens } from "@/db/repos/api-tokens";
import { listPatterns } from "@/db/repos/patterns";
import { getSettings } from "@/db/repos/settings";
import { requireUserId } from "@/lib/session";
import { Backup } from "./backup";
import { CliAccess } from "./cli-access";
import { DeleteAccount } from "./delete-account";
import { PatternManager } from "./pattern-manager";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const userId = await requireUserId();
  const settings = await getSettings(await getDb(), userId);
  if (!settings) redirect("/onboarding");
  const patterns = await listPatterns(await getDb(), userId);
  const tokens = (await listApiTokens(await getDb(), userId)).map((t) => ({
    ...t,
    createdAt: t.createdAt.toISOString(),
    lastUsedAt: t.lastUsedAt?.toISOString() ?? null,
    expiresAt: t.expiresAt.toISOString(),
  }));

  return (
    <>
      <PageHeader title="Settings" description="Everything the planner and scheduler work from." />
      <div className="flex flex-col gap-6">
        <PatternManager patterns={patterns} />
        <SettingsForm settings={settings} />
        <CliAccess tokens={tokens} />
        <Backup />
        <DeleteAccount />
      </div>
    </>
  );
}
