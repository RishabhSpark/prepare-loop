import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRightIcon,
  BarChart3Icon,
  CalendarClockIcon,
  CheckIcon,
  Code2Icon,
  KeyboardIcon,
  NetworkIcon,
  SunIcon,
} from "lucide-react";
import { auth } from "@/auth";
import {
  Eyebrow,
  Kbd,
  PhoneShot,
  ProductShot,
  Terminal,
  ctaLine,
  ctaSolid,
} from "@/components/marketing/kit";
import { DEFAULT_NEXT_PATH } from "@/lib/safe-next";
import { cn } from "@/lib/utils";
import { KeyboardSection } from "./keyboard-demo";

export const metadata = {
  title: { absolute: "Prepare Loop — interview prep and job search, on a loop" },
  description:
    "A personal command center for interview season: your own problems, patterns, companies and deadlines turned into a realistic daily plan, with revisions scheduled so you don't forget what you've solved.",
};

/**
 * Minutes free per weekday, as the onboarding question asks for them. The same week as the
 * demo account the screenshots come from, so the numbers on this page agree with them.
 */
const WEEK = [
  { day: "Mon", minutes: 90 },
  { day: "Tue", minutes: 120 },
  { day: "Wed", minutes: 60 },
  { day: "Thu", minutes: 120 },
  { day: "Fri", minutes: 0 },
  { day: "Sat", minutes: 0 },
  { day: "Sun", minutes: 240 },
];
const PEAK = Math.max(...WEEK.map((d) => d.minutes));

/** The default revision ladder (Settings → Revision tunes every step). */
const LADDER = [
  { result: "Clean", steps: ["3 days", "7", "14", "30"], tone: "good" },
  { result: "With hints", steps: ["2 days"], tone: "warn" },
  { result: "Failed", steps: ["tomorrow"], tone: "bad" },
] as const;

const FEATURES = [
  {
    icon: SunIcon,
    title: "Today",
    body: "Due revisions, interview prep, new problems from your weakest pattern and system design — fitted to the time you have. Unfinished work carries over instead of piling up.",
  },
  {
    icon: Code2Icon,
    title: "DSA with spaced repetition",
    body: "Patterns, difficulty, key-idea notes and an attempt log with a timer. Clean solves stretch the next review out; failures snap it back to tomorrow.",
  },
  {
    icon: NetworkIcon,
    title: "System design",
    body: "Concepts with a confidence score and review history, plus a practice log — so the ones you keep avoiding are the ones that surface.",
  },
  {
    icon: CalendarClockIcon,
    title: "Interviews, stories and mocks",
    body: "Upcoming rounds on a list or a calendar with prep checklists and focus patterns, a STAR story bank you link to them, and a mock interview log.",
  },
  {
    icon: BarChart3Icon,
    title: "Dashboard and weekly review",
    body: "Problems per week against your goal, clean-solve rate by pattern, planned vs actual time and the application funnel — then a place to write down what changes.",
  },
  {
    icon: KeyboardIcon,
    title: "Yours to keep",
    body: "Full JSON export and restore whenever you like. No analytics and no third-party error tracker.",
  },
];

const FIRST_RUN = [
  "Your time zone",
  "Your target date",
  "Minutes free on each day of the week",
  "New problems per day you're aiming for",
];

export default async function LandingPage() {
  // Signed in? There's nothing to sell you — go straight to the plan.
  const session = await auth();
  if (session?.user) redirect(DEFAULT_NEXT_PATH);

  return (
    <>
      {/* ---------------- hero ---------------- */}
      <section id="top" className="relative pt-6 pb-20 sm:pt-10 sm:pb-24">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
          <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
            <div className="flex flex-col items-start gap-5 sm:gap-6">
              {/* A readout from the app, not a claim about the reader — hence "the target
                  date", and small enough that the headline stays the loudest thing here. */}
              <div className="flex items-center gap-3.5">
                <b className="text-mk-ember font-mono text-[clamp(2.4rem,5.5vw,3.6rem)] leading-none font-medium tracking-[-0.045em] tabular-nums">
                  54
                </b>
                <span className="border-mk-line-2 text-mk-muted border-l pl-3.5 font-mono text-[10.5px] leading-[1.7] tracking-[0.14em] uppercase">
                  days to
                  <br />
                  the target date
                </span>
              </div>

              <h1 className="max-w-[19ch] text-[clamp(2.05rem,5vw,3.4rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-balance">
                Every problem you solve comes back before you forget it.
              </h1>
            </div>

            <div className="flex flex-col items-start gap-5 lg:pb-1.5">
              <p className="text-mk-ink-2 max-w-[44ch] text-[16.5px] leading-relaxed sm:text-[17.5px]">
                Prepare Loop is a personal command center for interview season. You bring the
                problems, patterns, companies and deadlines; it builds the day, schedules the
                revisions, and keeps your pipeline honest.
              </p>
              <div className="grid w-full gap-3 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                <Link href="/signin" className={ctaSolid}>
                  Start free
                </Link>
                <a href="#week" className={ctaLine}>
                  How it plans a week
                </a>
              </div>
              <p className="text-mk-muted text-[13px]">
                Sign in with Google or GitHub · nothing preloaded · export everything as JSON
              </p>
            </div>
          </div>

          <ProductShot
            name="today"
            path="/today"
            alt="The Today page: a 13-day streak, 5 revisions due, 54 days to the target date, a 'Behind pace' banner and the day's plan with interview prep for a Ramp onsite and five revisions."
            preload
            className="mk-rise mt-16 max-sm:hidden"
          />
          {/* On a phone, the app as it looks on a phone. */}
          <PhoneShot
            alt="The Today page on a phone: streak, revisions due, target date and time planned, the 'Behind pace' banner, then the plan."
            className="mt-12 sm:hidden"
          />
        </div>
      </section>

      {/* ---------------- your week ---------------- */}
      <section id="week" className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-6 sm:pb-26">
        <div className="mk-rise mb-10 flex max-w-[56ch] flex-col gap-4">
          <Eyebrow>Ask, then plan</Eyebrow>
          <h2 className="text-[clamp(1.7rem,3.4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
            It plans against the hours you actually said you had
          </h2>
          <p className="text-mk-ink-2 max-w-[50ch] text-[16.5px] sm:text-[17px]">
            On your first run it asks four things — and then every plan is cut to fit. No preloaded
            problem lists, no assumptions about your evenings.
          </p>
        </div>

        <div className="grid gap-10 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
          <div>
            <div className="border-mk-line-2 grid grid-cols-7 items-end gap-1.5 border-b pb-2.5 sm:gap-2">
              {WEEK.map((d) => (
                <div key={d.day} className="flex flex-col items-stretch gap-2 text-center">
                  <div
                    className={cn(
                      "min-h-1.5 rounded-t border border-b-0",
                      d.minutes === 0
                        ? "border-mk-line-2 bg-[repeating-linear-gradient(45deg,var(--mk-line),var(--mk-line)_3px,transparent_3px,transparent_6px)]"
                        : "border-mk-data/50 bg-mk-data/75",
                    )}
                    style={{ height: `${Math.max(6, (d.minutes / PEAK) * 148)}px` }}
                  />
                  <b className="text-mk-ink-2 font-mono text-[11px] font-normal tabular-nums">
                    {d.minutes}
                  </b>
                  <i className="text-mk-muted font-mono text-[10px] tracking-[0.1em] uppercase not-italic">
                    {d.day}
                  </i>
                </div>
              ))}
            </div>
            <dl className="text-mk-muted mt-4 flex flex-wrap gap-x-7 gap-y-2.5 text-[13.5px]">
              {[
                ["630 min", "a week to work with"],
                ["38", "study days to your target"],
                ["79", "problems in the backlog"],
              ].map(([value, label]) => (
                <span key={label} className="flex gap-1.5">
                  <dt className="text-mk-ink font-medium tabular-nums">{value}</dt>
                  <dd>{label}</dd>
                </span>
              ))}
              <span className="flex gap-1.5 text-amber-700 dark:text-amber-400">
                <dt className="font-medium tabular-nums">2.1 a day needed</dt>
                <dd>— your goal is 2</dd>
              </span>
            </dl>
          </div>

          <div className="mk-rise border-mk-line bg-mk-card flex flex-col gap-3.5 rounded-xl border p-6">
            <Eyebrow tone="muted">First run</Eyebrow>
            <h3 className="text-[19px] font-semibold tracking-tight">
              Four questions, then it plans
            </h3>
            <ul className="flex flex-col gap-2">
              {FIRST_RUN.map((q) => (
                <li key={q} className="text-mk-ink-2 flex items-start gap-2.5 text-[13.5px]">
                  <CheckIcon className="text-mk-good mt-0.5 size-3.5 shrink-0" strokeWidth={2.5} />
                  {q}
                </li>
              ))}
            </ul>
            <p className="text-mk-muted text-[12.5px]">
              Every number stays editable in Settings, and the app tells you when the arithmetic
              stops working instead of letting you drift.
            </p>
          </div>
        </div>
      </section>

      {/* ---------------- revision ---------------- */}
      <section
        id="revision"
        className="border-mk-line bg-mk-card-2 mb-24 border-t border-b py-20 sm:mb-26 sm:py-22"
      >
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="mk-rise flex flex-col gap-5">
            <Eyebrow>Spaced repetition</Eyebrow>
            <h2 className="text-[clamp(1.7rem,3.4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
              The revision queue does the remembering
            </h2>
            <p className="text-mk-ink-2 max-w-[48ch] text-[16.5px] sm:text-[17px]">
              Log how an attempt went and the next review is scheduled for you. Problems come back
              on a ladder, so the ones you know drift further apart and the shaky ones stay close.
            </p>
            <dl className="flex flex-col gap-2.5">
              {LADDER.map((row) => (
                <div key={row.result} className="flex flex-wrap items-center gap-2 text-[13.5px]">
                  <dt
                    className={cn(
                      "w-24 shrink-0 font-medium",
                      row.tone === "good" && "text-mk-good",
                      row.tone === "warn" && "text-amber-700 dark:text-amber-400",
                      row.tone === "bad" && "text-red-700 dark:text-red-400",
                    )}
                  >
                    {row.result}
                  </dt>
                  <dd className="flex flex-wrap items-center gap-1.5">
                    {row.steps.map((step, i) => (
                      <span key={step} className="flex items-center gap-1.5">
                        {i > 0 && <ArrowRightIcon className="text-mk-muted size-3" />}
                        <span className="border-mk-line bg-mk-card rounded-md border px-2 py-0.5 font-mono text-[12px] tabular-nums">
                          {step}
                        </span>
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-mk-muted text-[13px]">
              Two clean solves at a long interval and it&apos;s mastered. Every step is yours to
              change in Settings.
            </p>
          </div>
          <ProductShot
            name="revision"
            path="/revision"
            alt="The revision queue: five problems due today, each with its difficulty, pattern and last result, and Failed, Hints and Clean buttons to log a review in one click."
            sizes="(min-width: 1024px) 600px, 100vw"
            crop="1432 / 1260"
            className="mk-rise"
          />
        </div>
      </section>

      {/* ---------------- pipeline ---------------- */}
      <section id="pipeline" className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-6 sm:pb-26">
        <div className="mk-rise mb-10 flex max-w-[56ch] flex-col gap-4">
          <Eyebrow>Applications</Eyebrow>
          <h2 className="text-[clamp(1.7rem,3.4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
            The job search half, where nothing falls through
          </h2>
          <p className="text-mk-ink-2 max-w-[50ch] text-[16.5px] sm:text-[17px]">
            Drag the board with the mouse or the keyboard. Every application keeps its stage
            history, its contacts and a next action with a date — and overdue follow-ups show up as
            tasks on Today.
          </p>
        </div>
        <ProductShot
          name="applications"
          path="/applications"
          alt="The applications board: an overdue follow-up for Northwind at the top, then Wishlist, Applied, Recruiter screen, Technical screen and Onsite columns of application cards."
          className="mk-rise"
        />
      </section>

      {/* ---------------- features ---------------- */}
      <section id="features" className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-6 sm:pb-26">
        <div className="mk-rise mb-10 flex max-w-[56ch] flex-col gap-4">
          <Eyebrow>What&apos;s inside</Eyebrow>
          <h2 className="text-[clamp(1.7rem,3.4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
            One app for the whole season
          </h2>
          <p className="text-mk-ink-2 max-w-[50ch] text-[16.5px] sm:text-[17px]">
            Prep and pipeline live together, because they compete for the same evenings.
          </p>
        </div>

        <div className="mb-12 grid gap-6 md:grid-cols-2">
          <ProductShot
            name="dashboard"
            path="/dashboard"
            alt="The dashboard: streak, problems started, system design practice and applications, a chart of new problems per week against the goal, and clean-solve rate by pattern, weakest first."
            sizes="(min-width: 768px) 540px, 100vw"
            crop="1432 / 1280"
            className="mk-rise"
          />
          <ProductShot
            name="interviews"
            path="/interviews"
            alt="Upcoming interviews: a Vantage recruiter call, a Ramp DSA round with focus patterns and a Corvid system design round, each with a prep checklist."
            sizes="(min-width: 768px) 540px, 100vw"
            crop="1432 / 1280"
            className="mk-rise"
          />
        </div>

        <div className="mk-rise grid md:grid-cols-2 md:gap-x-14">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="border-mk-line-2 grid grid-cols-[26px_1fr] gap-3.5 border-t py-6"
            >
              <Icon className="text-mk-ember mt-0.5 size-5" />
              <div>
                <h3 className="mb-1.5 text-[16.5px] font-semibold tracking-tight">{title}</h3>
                <p className="text-mk-ink-2 text-[14.5px] leading-relaxed">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- keyboard ---------------- */}
      <section id="keyboard" className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-6 sm:pb-26">
        <div className="mk-rise mb-10 flex max-w-[56ch] flex-col gap-4">
          <Eyebrow>Keyboard-first</Eyebrow>
          <h2 className="text-[clamp(1.7rem,3.4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
            Built for people who don&apos;t reach for the mouse
          </h2>
          <p className="text-mk-ink-2 max-w-[50ch] text-[16.5px] sm:text-[17px]">
            Try it on this page: press <Kbd>⌘K</Kbd>, or <Kbd>g</Kbd> then a letter, or <Kbd>?</Kbd>{" "}
            for the list. It&apos;s the same command palette the app uses.
          </p>
        </div>
        <KeyboardSection />
      </section>

      {/* ---------------- CLI and agents ---------------- */}
      <section id="cli" className="border-mk-line bg-mk-card-2 border-t border-b py-20 sm:py-22">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 sm:px-6 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="mk-rise flex flex-col gap-4">
            <Eyebrow>CLI and agent skill</Eyebrow>
            <h2 className="text-[clamp(1.6rem,3vw,2.2rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
              Or talk to your prep from the terminal
            </h2>
            <p className="text-mk-ink-2 max-w-[48ch] text-[16px] leading-relaxed">
              Everything the app can do is an operation the{" "}
              <code className="font-mono">prepareloop</code> CLI can do too — the same handlers, the
              same user scoping, authenticated with a personal token. Add the bundled skill to your
              coding agent — Claude Code, Codex, Cursor, Antigravity, Gemini CLI or Copilot — and it
              can read and update your real data.
            </p>
            <p className="text-mk-muted text-[13px] leading-relaxed">
              “What&apos;s on my plate today?” · “Log Two Sum, solved clean in 25 minutes” · “I have
              a Ramp onsite Thursday — what should I prep and which stories fit?”
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Link href="/install" className={ctaSolid}>
                Install the CLI
              </Link>
              <Link href="/docs/cli" className={ctaLine}>
                How to use it
              </Link>
            </div>
          </div>

          <Terminal
            title="zsh — prepareloop"
            className="mk-rise shadow-xl shadow-black/10 dark:shadow-black/50"
            lines={[
              "$ prepareloop today",
              "Today — 2026-11-24 (UTC)",
              "Streak 13 days · 54 days to 2027-01-17",
              "Behind pace: 79 in backlog needs 2.1/day, goal is 2/day.",
              "",
              "Plan (110/120 min)",
              "  ○ Prep for Ramp DSA interview 30m · interview_prep",
              "  ✓ Revise: Coin Change 15m · revision",
              "",
              '$ prepareloop attempt "merge intervals" clean --minutes 18',
              "Logged Merge Intervals. Next review on 2026-12-01. Plan task done.",
            ]}
          />
        </div>
      </section>

      {/* ---------------- closing ---------------- */}
      <section className="mx-auto w-full max-w-6xl px-5 py-24 sm:px-6 sm:py-26">
        {/* Dark in both themes, so the foreground is set explicitly for each. */}
        <div className="mk-rise relative flex flex-col items-start gap-5 overflow-hidden rounded-2xl bg-neutral-950 px-7 py-12 text-white sm:px-10 sm:py-14 dark:bg-neutral-900">
          <span
            aria-hidden="true"
            className="border-mk-ember-on-dark/60 shadow-[0_0_0_40px_--alpha(var(--brand-on-dark)/10%)] pointer-events-none absolute -top-30 -right-30 size-[420px] rounded-full border"
          />
          <Eyebrow tone="on-dark">Free</Eyebrow>
          <h2 className="relative max-w-[26ch] text-[clamp(1.8rem,3.8vw,2.7rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
            Interview season is long. Spend it on a loop, not a scramble.
          </h2>
          <p className="relative max-w-[46ch] text-[16.5px] opacity-75">
            Sign in, answer four questions, add your first few problems — and tomorrow morning the
            plan is already waiting.
          </p>
          <div className="relative flex w-full flex-wrap items-center gap-3">
            <Link
              href="/signin"
              className={cn(ctaSolid, "bg-white text-neutral-950 hover:bg-white/90 max-sm:flex-1")}
            >
              Start free
            </Link>
            <a
              href="#top"
              className={cn(
                ctaLine,
                "border-white/25 text-current hover:border-white hover:bg-white/10 max-sm:flex-1",
              )}
            >
              Back to the top
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
