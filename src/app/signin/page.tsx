import { redirect } from "next/navigation";
import { auth, configuredProviders, signIn } from "@/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { safeNextPath } from "@/lib/safe-next";
import { SIGN_IN_PROBLEMS, isSignInProblem } from "@/lib/sign-in-problem";

export const metadata = { title: "Sign in" };

const ERROR_MESSAGES: Record<string, string> = {
  OAuthAccountNotLinked:
    "That email is already registered with a different sign-in method. Please use the one you signed up with.",
  AccessDenied: "Access was denied. Please try again.",
};

export default async function SignInPage(props: PageProps<"/signin">) {
  const { error, reason, next } = await props.searchParams;
  const redirectTo = safeNextPath(next);
  const session = await auth();
  if (session?.user) redirect(redirectTo);

  const errorKey = typeof error === "string" ? error : undefined;
  const errorMessage = errorKey
    ? isSignInProblem(reason)
      ? SIGN_IN_PROBLEMS[reason]
      : (ERROR_MESSAGES[errorKey] ?? "Sign-in failed. Please try again.")
    : undefined;
  const providers = configuredProviders();

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Offer Loop</CardTitle>
          <CardDescription>Sign in to track your interview prep and job search.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {errorMessage && (
            <p role="alert" className="text-destructive text-sm">
              {errorMessage}
            </p>
          )}
          {providers.length === 0 && (
            <p className="text-muted-foreground text-sm">
              No sign-in providers are configured. Add Google or GitHub OAuth credentials to{" "}
              <code>.env.local</code> (see the README).
            </p>
          )}
          {providers.map((provider) => (
            <form
              key={provider.id}
              action={async () => {
                "use server";
                await signIn(provider.id, { redirectTo });
              }}
            >
              <Button type="submit" variant="outline" className="w-full">
                Continue with {provider.name}
              </Button>
            </form>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}
