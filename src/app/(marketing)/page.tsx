import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BarChart3Icon,
  CalendarClockIcon,
  CheckIcon,
  Code2Icon,
  KeyboardIcon,
  NetworkIcon,
  SunIcon,
} from "lucide-react";
import { auth } from "@/auth";
import { Eyebrow, Kbd, ctaLine, ctaSolid } from "@/components/marketing/kit";
import { DEFAULT_NEXT_PATH } from "@/lib/safe-next";
import { cn } from "@/lib/utils";
import { KeyboardSection } from "./keyboard-demo";
import { TodayPanel } from "./today-panel";

export const metadata = {
  title: { absolute: "Prepare Loop — interview prep and job search, on a loop" },
  description:
    "A personal command center for interview season: your own problems, patterns, companies and deadlines turned into a realistic daily plan, with revisions scheduled so you don't forget what you've solved.",
};

/** Minutes free per weekday, as the onboarding question asks for them. */
const WEEK = [
  { day: "Mon", minutes: 90 },
  { day: "Tue", minutes: 120 },
  { day: "Wed", minutes: 60 },
  { day: "Thu", minutes: 120 },
  { day: "Fri", minutes: 0 },
  { day: "Sat", minutes: 240 },
  { day: "Sun", minutes: 180 },
];
const PEAK = Math.max(...WEEK.map((d) => d.minutes));

type Lane = {
  stage: string;
  count: number;
  /** `hot` needs attention now; `win` is the stage worth celebrating. */
  cards: { name: string; role: string; due: string; hot?: boolean; win?: boolean }[];
};

const LANES: Lane[] = [
  {
    stage: "Applied",
    count: 4,
    cards: [
      {
        name: "Northwind",
        role: "Backend Engineer",
        due: "follow up — 9 days, no reply",
        hot: true,
      },
      { name: "Helix", role: "Platform Engineer", due: "applied 2 days ago" },
    ],
  },
  {
    stage: "Screen",
    count: 2,
    cards: [{ name: "Vantage", role: "Senior SWE · referral", due: "recruiter call Mon 11:00" }],
  },
  {
    stage: "Onsite",
    count: 1,
    cards: [
      { name: "Ramp", role: "Senior SWE, Payments", due: "Thursday · 3/7 prep done", hot: true },
    ],
  },
  {
    stage: "Offer",
    count: 1,
    cards: [{ name: "Kestrel", role: "Staff Engineer", due: "compare side by side", win: true }],
  },
];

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
    body: "Full JSON export and restore, no analytics and no third-party error tracker. Run it on your own machine with SQLite, or deploy it yourself.",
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
      <section id="top" className="relative pt-7 pb-24">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="flex flex-col items-start gap-6">
            {/* A readout from the app, not a claim about the reader — hence "the target
                date", and small enough that the headline stays the loudest thing here. */}
            <div className="flex items-center gap-3.5">
              <b className="text-mk-ember font-mono text-[clamp(2.6rem,5.5vw,3.6rem)] leading-none font-medium tracking-[-0.045em] tabular-nums">
                54
              </b>
              <span className="border-mk-line-2 text-mk-muted border-l pl-3.5 font-mono text-[10.5px] leading-[1.7] tracking-[0.14em] uppercase">
                days to
                <br />
                the target date
              </span>
            </div>

            <h1 className="max-w-[19ch] text-[clamp(2.1rem,4.4vw,3.3rem)] leading-[1.06] font-semibold tracking-[-0.03em] text-balance">
              Every problem you solve comes back before you forget it.
            </h1>

            <p className="text-mk-ink-2 max-w-[42ch] text-[17.5px] leading-relaxed">
              Prepare Loop is a personal command center for interview season. You bring the
              problems, patterns, companies and deadlines; it builds the day, schedules the
              revisions, and keeps your pipeline honest.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link href="/signin" className={ctaSolid}>
                Start free
              </Link>
              <a href="#week" className={ctaLine}>
                See how it plans a week
              </a>
            </div>

            <p className="text-mk-muted text-[13px]">
              Sign in with Google or GitHub · nothing preloaded · export everything as JSON
            </p>
          </div>

          <TodayPanel className="mk-rise lg:-mr-20" />
        </div>
      </section>

      {/* ---------------- your week ---------------- */}
      <section id="week" className="mx-auto w-full max-w-6xl px-6 pb-26">
        <div className="mk-rise mb-10 flex max-w-[56ch] flex-col gap-4">
          <Eyebrow>Ask, then plan</Eyebrow>
          <h2 className="text-[clamp(1.8rem,3.4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
            It plans against the hours you actually said you had
          </h2>
          <p className="text-mk-ink-2 max-w-[50ch] text-[17px]">
            On your first run it asks four things — and then every plan is cut to fit. No preloaded
            problem lists, no assumptions about your evenings.
          </p>
        </div>

        <div className="grid gap-10 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
          <div>
            <div className="border-mk-line-2 grid grid-cols-7 items-end gap-2 border-b pb-2.5">
              {WEEK.map((d) => (
                <div key={d.day} className="flex flex-col items-stretch gap-2 text-center">
                  <div
                    className={cn(
                      "min-h-1.5 rounded-t border border-b-0",
                      d.minutes === 0
                        ? "border-mk-line-2 bg-[repeating-linear-gradient(45deg,var(--mk-line),var(--mk-line)_3px,transparent_3px,transparent_6px)]"
                        : "border-mk-ember/45 bg-gradient-to-t from-mk-ember/80 to-mk-ember/40",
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
                ["810 min", "a week to work with"],
                ["38", "study days to your target"],
                ["86", "problems in the backlog"],
              ].map(([value, label]) => (
                <span key={label} className="flex gap-1.5">
                  <dt className="text-mk-ink font-medium tabular-nums">{value}</dt>
                  <dd>{label}</dd>
                </span>
              ))}
              <span className="text-mk-ember flex gap-1.5">
                <dt className="font-medium tabular-nums">2.3 a day needed</dt>
                <dd>— your goal is 2</dd>
              </span>
            </dl>
          </div>

          <div className="mk-rise border-mk-line bg-mk-card flex flex-col gap-3.5 rounded-2xl border p-6">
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

      {/* ---------------- pipeline ---------------- */}
      <section id="pipeline" className="border-mk-line bg-mk-card mb-26 border-t border-b py-22">
        <div className="mx-auto w-full max-w-6xl px-6">
          <div className="mk-rise mb-10 flex max-w-[56ch] flex-col gap-4">
            <Eyebrow>Applications</Eyebrow>
            <h2 className="text-[clamp(1.8rem,3.4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
              The job search half, where nothing falls through
            </h2>
            <p className="text-mk-ink-2 max-w-[50ch] text-[17px]">
              Drag the board with the mouse or the keyboard. Every application keeps its stage
              history, its contacts and a next action with a date — and overdue follow-ups show up
              as tasks on Today.
            </p>
          </div>

          <div className="mk-rise grid grid-cols-[repeat(4,minmax(220px,1fr))] gap-3 overflow-x-auto pb-1.5">
            {LANES.map((lane) => (
              <div key={lane.stage} className="flex flex-col gap-2.5">
                <div
                  className={cn(
                    "flex items-baseline gap-2 border-b-2 pb-2",
                    lane.stage === "Offer" ? "border-mk-good" : "border-mk-line-2",
                  )}
                >
                  <b className="text-mk-ink-2 font-mono text-[10.5px] font-normal tracking-[0.14em] uppercase">
                    {lane.stage}
                  </b>
                  <span className="text-mk-muted ml-auto font-mono text-[11px] tabular-nums">
                    {lane.count}
                  </span>
                </div>
                {lane.cards.map((card) => (
                  <div
                    key={card.name}
                    className={cn(
                      "flex flex-col gap-1.5 rounded-lg border p-3",
                      card.hot
                        ? "border-mk-ember/55 bg-mk-ember-wash"
                        : card.win
                          ? "border-mk-good/50 bg-mk-card-2"
                          : "border-mk-line bg-mk-card-2",
                    )}
                  >
                    <b className="text-[14.5px] font-semibold tracking-tight">{card.name}</b>
                    <span className="text-mk-muted text-[12.5px]">{card.role}</span>
                    <span
                      className={cn(
                        "font-mono text-[10.5px]",
                        card.hot ? "text-mk-ember" : "text-mk-muted",
                      )}
                    >
                      {card.due}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- features ---------------- */}
      <section id="features" className="mx-auto w-full max-w-6xl px-6 pb-26">
        <div className="mk-rise mb-8 flex max-w-[56ch] flex-col gap-4">
          <Eyebrow>What&apos;s inside</Eyebrow>
          <h2 className="text-[clamp(1.8rem,3.4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
            One app for the whole season
          </h2>
          <p className="text-mk-ink-2 max-w-[50ch] text-[17px]">
            Prep and pipeline live together, because they compete for the same evenings.
          </p>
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
      <section id="keyboard" className="mx-auto w-full max-w-6xl px-6 pb-26">
        <div className="mk-rise mb-10 flex max-w-[56ch] flex-col gap-4">
          <Eyebrow>Keyboard-first</Eyebrow>
          <h2 className="text-[clamp(1.8rem,3.4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
            Built for people who don&apos;t reach for the mouse
          </h2>
          <p className="text-mk-ink-2 max-w-[50ch] text-[17px]">
            Try it on this page: press <Kbd>⌘K</Kbd>, or <Kbd>g</Kbd> then a letter, or <Kbd>?</Kbd>{" "}
            for the list. It&apos;s the same command palette the app uses.
          </p>
        </div>
        <KeyboardSection />
      </section>

      {/* ---------------- CLI and agents ---------------- */}
      <section id="cli" className="border-mk-line bg-mk-card border-t border-b py-22">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-6 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="mk-rise flex flex-col gap-4">
            <Eyebrow>CLI and agent skill</Eyebrow>
            <h2 className="text-[clamp(1.7rem,3vw,2.2rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
              Or talk to your prep from the terminal
            </h2>
            <p className="text-mk-ink-2 max-w-[48ch] text-[16px] leading-relaxed">
              Everything the app can do is an operation the{" "}
              <code className="font-mono">prepareloop</code> CLI can do too — the same handlers, the
              same user scoping, authenticated with a personal token. Install the bundled skill and
              Claude Code can read and update your real data.
            </p>
            <p className="text-mk-muted text-[13px] leading-relaxed">
              “What&apos;s on my plate today?” · “Log Two Sum, solved clean in 25 minutes” · “I have
              a Ramp onsite Friday — what should I prep and which stories fit?”
            </p>
          </div>

          <figure className="mk-rise border-mk-line bg-mk-card-2 overflow-hidden rounded-2xl border shadow-xl shadow-black/10 dark:shadow-black/50">
            <div className="border-mk-line text-mk-muted bg-mk-card flex h-9 items-center gap-2 border-b px-3 font-mono text-[11px]">
              <span className="bg-mk-line-2 size-2.5 rounded-full" />
              <span className="bg-mk-line-2 size-2.5 rounded-full" />
              <span className="bg-mk-line-2 size-2.5 rounded-full" />
              <span className="ml-1.5">zsh — prepareloop</span>
            </div>
            <pre className="text-mk-muted overflow-x-auto px-4 py-4 font-mono text-[12.5px] leading-[1.85]">
              <code>
                <span className="text-mk-ember">$</span>{" "}
                <span className="text-mk-ink">prepareloop today</span>
                {"\n"}Tue 24 Nov · 95/120 min planned · streak 12 days{"\n"}
                <span className="text-mk-ember">! behind pace</span> — 86 backlog, 38 study days →
                2.3/day{"\n"}
                {"  [x] revision  Longest Substring Without…   15m\n"}
                {"  [ ] interview Prep: Ramp onsite, Thursday  25m\n"}
                {"\n"}
                <span className="text-mk-ember">$</span>{" "}
                <span className="text-mk-ink">
                  prepareloop attempt &quot;two sum&quot; clean --minutes 25
                </span>
                {"\n"}logged · next review{" "}
                <span className="text-mk-data dark:text-mk-data">2026-12-15</span> (ladder step 5)
                {"\n"}plan task “new problem” ticked off
              </code>
            </pre>
          </figure>
        </div>
      </section>

      {/* ---------------- closing ---------------- */}
      <section className="mx-auto w-full max-w-6xl px-6 py-26">
        {/* Dark in both themes, so the foreground is set explicitly for each. */}
        <div className="mk-rise bg-mk-ink dark:text-mk-ink relative flex flex-col items-start gap-5 overflow-hidden rounded-2xl px-10 py-14 text-white dark:bg-black">
          <span
            aria-hidden="true"
            className="border-mk-ember/60 shadow-[0_0_0_40px_--alpha(var(--mk-ember)/10%)] pointer-events-none absolute -top-30 -right-30 size-[420px] rounded-full border"
          />
          <Eyebrow tone="on-dark">Free · open source · self-hostable</Eyebrow>
          <h2 className="max-w-[26ch] text-[clamp(1.9rem,3.8vw,2.7rem)] leading-tight font-semibold tracking-[-0.03em] text-balance">
            Interview season is long. Spend it on a loop, not a scramble.
          </h2>
          <p className="max-w-[46ch] text-[16.5px] opacity-75">
            Sign in, answer four questions, add your first few problems — and tomorrow morning the
            plan is already waiting.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/signin" className={ctaSolid}>
              Start free
            </Link>
            <a
              href="#top"
              className={cn(
                ctaLine,
                "border-white/25 text-current hover:border-white hover:bg-white/10",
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
