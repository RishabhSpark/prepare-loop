import { redirect } from "next/navigation";
import { LoopMark } from "@/components/brand";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { getSettings } from "@/db/repos/settings";
import { requireUserId } from "@/lib/session";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const userId = await requireUserId();
  if (await getSettings(await getDb(), userId)) redirect("/today");

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl items-center p-4">
      <Card className="w-full">
        <CardHeader>
          <LoopMark className="mb-2 size-8" />
          <CardTitle className="text-xl">Welcome to Prepare Loop</CardTitle>
          <CardDescription>
            A few questions so the planner can fit your schedule. You can change all of this later
            in Settings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OnboardingForm />
        </CardContent>
      </Card>
    </main>
  );
}
