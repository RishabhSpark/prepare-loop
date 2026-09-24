import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getDb } from "@/db/client";
import { getSettings } from "@/db/repos/settings";
import { requireUserId } from "@/lib/session";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const userId = await requireUserId();
  const settings = getSettings(getDb(), userId);
  if (!settings) redirect("/onboarding");

  return (
    <>
      <PageHeader title="Settings" description="Everything the planner and scheduler work from." />
      <SettingsForm settings={settings} />
    </>
  );
}
