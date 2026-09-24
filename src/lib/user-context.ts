import "server-only";
import { redirect } from "next/navigation";
import { todayFor } from "@/core/dates";
import type { Db } from "@/db/client";
import { getSettings } from "@/db/repos/settings";

/** The user's settings and their "today", or a redirect to onboarding. */
export async function loadUserContext(db: Db, userId: string) {
  const settings = await getSettings(db, userId);
  if (!settings) redirect("/onboarding");
  return { settings, today: todayFor(settings.timeZone, new Date()) };
}
