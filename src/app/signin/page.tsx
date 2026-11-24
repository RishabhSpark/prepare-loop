import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircleIcon, ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import { auth, configuredProviders, signIn } from "@/auth";
import { LegalLinks } from "@/components/legal";
import { LoopMark } from "@/components/marketing/kit";
import { ProviderIcon } from "@/components/marketing/provider-icons";
import { safeNextPath } from "@/lib/safe-next";
import { SIGN_IN_PROBLEMS, isSignInProblem } from "@/lib/sign-in-problem";

export const metadata = { title: "Sign in" };

const ERROR_MESSAGES: Record<string, string> = {
  OAuthAccountNotLinked:
    "That email is already registered with a different sign-in method. Please use the one you signed up with.",
  AccessDenied: "Access was denied. Please try again.",
};

/** Illustrative, so the left panel isn't making claims about a visitor's own account. */
const SAMPLE_STATS = [
  { value: "7", label: "revisions due" },
  { value: "12", label: "day streak" },
  { value: "54", label: "days to target" },
  { value: "3", label: "follow-ups" },
];

export default async function SignInPage(props: PageProps<"/signin">) {
  const { error, reason, next, deleted } = await props.searchParams;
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
    <main className="bg-mk-card text-mk-ink grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* ---- the product side ---- */}
      <div className="bg-mk-ink text-white relative hidden flex-col gap-7 overflow-hidden px-11 py-12 lg:flex dark:bg-black dark:text-mk-ink">
        <span
          aria-hidden="true"
          className="border-mk-ember/65 shadow-[0_0_0_56px_--alpha(var(--mk-ember)/9%)] pointer-events-none absolute -bottom-55 -left-45 size-[520px] rounded-full border"
        />
        <Link
          href="/"
          className="relative flex items-center gap-2.5 font-semibold tracking-tight focus-visible:outline-mk-ember rounded focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <LoopMark />
          Prepare Loop
        </Link>

        <div className="relative mt-auto flex flex-col gap-5">
          <p className="text-mk-ember-on-dark font-mono text-[10.5px] tracking-[0.16em] uppercase">
            Where you left off
          </p>
          <h2 className="max-w-[22ch] text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
            Your plan for today is already built.
          </h2>
          <dl className="flex flex-wrap gap-7 border-t border-white/15 pt-5">
            {SAMPLE_STATS.map((s) => (
              <div key={s.label} className="flex flex-col gap-0.5">
                <dt className="text-mk-ember-on-dark font-mono text-[21px] font-medium tabular-nums">
                  {s.value}
                </dt>
                <dd className="font-mono text-[10px] tracking-[0.12em] uppercase opacity-60">
                  {s.label}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-[12px] opacity-50">A typical Tuesday, six weeks in.</p>
        </div>
      </div>

      {/* ---- the form side ---- */}
      <div className="grid place-items-center px-8 py-12">
        <div className="flex w-full max-w-[352px] flex-col gap-7">
          <Link
            href="/"
            className="text-mk-muted hover:text-mk-ink focus-visible:outline-mk-ember inline-flex items-center gap-2 rounded text-[13.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <ArrowLeftIcon className="size-3.5" />
            Back to home
          </Link>

          <div className="flex flex-col gap-2">
            <h1 className="text-[26px] font-semibold tracking-[-0.03em]">Sign in</h1>
            <p className="text-mk-muted text-[14.5px]">
              No passwords. Pick the account you signed up with.
            </p>
          </div>

          {deleted === "1" && (
            <p
              role="status"
              className="border-mk-line bg-mk-card-2 text-mk-ink-2 rounded-lg border px-3 py-2.5 text-[12.5px] leading-relaxed"
            >
              Your account and all its data have been deleted.
            </p>
          )}

          {errorMessage && (
            <p
              role="alert"
              className="border-mk-ember/50 bg-mk-ember-wash text-mk-ink-2 flex gap-2.5 rounded-lg border px-3 py-2.5 text-[12.5px] leading-relaxed"
            >
              <AlertCircleIcon className="text-mk-ember mt-0.5 size-3.5 shrink-0" />
              {errorMessage}
            </p>
          )}

          {providers.length === 0 && (
            <p className="text-mk-muted text-[13px] leading-relaxed">
              No sign-in providers are configured. Add Google or GitHub OAuth credentials to{" "}
              <code className="font-mono">.env.local</code> (see the README).
            </p>
          )}

          <div className="flex flex-col gap-2.5">
            {providers.map((provider) => (
              <form
                key={provider.id}
                action={async () => {
                  "use server";
                  await signIn(provider.id, { redirectTo });
                }}
              >
                <button
                  type="submit"
                  className="border-mk-line-2 bg-mk-card text-mk-ink hover:border-mk-ember hover:bg-mk-ember-wash focus-visible:outline-mk-ember flex h-12 w-full items-center gap-3 rounded-lg border px-4 text-[15px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <ProviderIcon id={provider.id} />
                  Continue with {provider.name}
                  <ArrowRightIcon className="text-mk-muted ml-auto size-3.5" />
                </button>
              </form>
            ))}
          </div>

          <p className="text-mk-muted text-[12.5px] leading-relaxed">
            New here? Signing in creates your account. You&apos;ll set a time zone, a target date
            and your hours per weekday — then it starts planning.
          </p>

          <p className="text-mk-muted text-[12.5px] leading-relaxed">
            By continuing you agree to the terms and privacy policy.
          </p>
          <LegalLinks className="text-mk-muted flex gap-5 text-[12.5px]" />
        </div>
      </div>
    </main>
  );
}
