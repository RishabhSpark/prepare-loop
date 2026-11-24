import Link from "next/link";
import { Eyebrow, Terminal, ctaSolid } from "@/components/marketing/kit";
import { AGENT_NAMES, AGENTS } from "../../../../../cli/src/agents";

export const metadata = {
  title: "Using the CLI",
  description:
    "How to use the prepareloop command-line tool and agent skill: signing in, everyday commands, scripting with --json, and asking your coding agent about your prep.",
};

const SECTIONS = [
  { id: "basics", label: "The basics" },
  { id: "signing-in", label: "Signing in and accounts" },
  { id: "prep", label: "Your prep" },
  { id: "search", label: "Your job search" },
  { id: "agents", label: "With your coding agent" },
  { id: "scripting", label: "Scripting" },
  { id: "trouble", label: "When something's off" },
];

const p = "text-mk-ink-2 max-w-[64ch] text-[15px] leading-relaxed";
const code = "bg-mk-card-2 border-mk-line rounded border px-1 py-px font-mono text-[0.88em]";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="flex scroll-mt-32 flex-col gap-4 pb-14 lg:scroll-mt-24">
      <h2 className="text-[22px] font-semibold tracking-tight sm:text-[24px]">{title}</h2>
      {children}
    </section>
  );
}

const EXIT_CODES = [
  ["0", "success"],
  ["2", "invalid input"],
  ["3", "not found"],
  ["4", "not signed in, or not allowed"],
  ["5", "the app is unreachable"],
  ["1", "anything else"],
];

export default function CliDocsPage() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 pt-10 pb-24 sm:px-6 sm:pt-14 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16">
      <aside className="hidden lg:block">
        <nav aria-label="On this page" className="sticky top-24 flex flex-col gap-1 text-[13.5px]">
          <p className="text-mk-muted mb-2 font-mono text-[10.5px] tracking-[0.16em] uppercase">
            On this page
          </p>
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="text-mk-muted hover:text-mk-ink rounded py-1 transition-colors"
            >
              {s.label}
            </a>
          ))}
          <Link href="/install" className="text-mk-ember mt-4 py-1 font-medium">
            Install →
          </Link>
        </nav>
      </aside>

      <article className="min-w-0 max-w-3xl">
        <header className="mb-12 flex flex-col gap-4">
          <Eyebrow>Docs</Eyebrow>
          <h1 className="text-[clamp(2rem,5vw,2.9rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-balance">
            Using the CLI
          </h1>
          <p className="text-mk-ink-2 max-w-[58ch] text-[16.5px] leading-relaxed">
            <code className="font-mono">prepareloop</code> does everything the app does, from a
            terminal, on your own data only — the same operations and the same checks as the
            website. Not installed yet?{" "}
            <Link href="/install" className="text-mk-ember underline underline-offset-4">
              Install it
            </Link>{" "}
            first; it takes about five minutes.
          </p>
        </header>

        <Section id="basics" title="The basics">
          <p className={p}>
            Start every day with <code className={code}>today</code>: the plan, revisions due,
            follow-ups, upcoming interviews, your streak and whether you&apos;re on pace.
          </p>
          <Terminal
            lines={[
              "$ prepareloop today",
              "Today — 2026-11-24 (UTC)",
              "Streak 13 days · 54 days to 2027-01-17",
              "Behind pace: 79 in backlog needs 2.1/day, goal is 2/day.",
              "",
              "Plan (110/120 min)",
              "  ○ Prep for Ramp DSA interview 30m · interview_prep",
              "  ✓ Revise: Coin Change 15m · revision",
              "  ○ Revise: Merge Intervals 15m · revision",
              "  ○ Follow up: Northwind — Backend Engineer 5m · follow_up",
            ]}
          />
          <p className={p}>
            Commands are grouped the way the app is: <code className={code}>problems</code>,{" "}
            <code className={code}>revision</code>, <code className={code}>concepts</code>,{" "}
            <code className={code}>applications</code>, <code className={code}>interviews</code>,{" "}
            <code className={code}>stories</code>, <code className={code}>offers</code> and so on.
            Every command explains itself: <code className={code}>prepareloop --help</code> lists
            them, <code className={code}>prepareloop applications --help</code> lists what one group
            can do, and each command&apos;s help ends with examples. Names work wherever an id does
            — <code className={code}>&quot;two sum&quot;</code>, <code className={code}>ramp</code>.
          </p>
          <p className={p}>
            <code className={code}>prepareloop search &lt;text&gt;</code> finds anything by name:
            problems, patterns, concepts, applications, companies, contacts, interviews, stories and
            lists.
          </p>
        </Section>

        <Section id="signing-in" title="Signing in and accounts">
          <Terminal
            lines={["$ prepareloop login", "$ prepareloop status", "$ prepareloop whoami"]}
          />
          <p className={p}>
            <code className={code}>login</code> opens your browser to approve this device and saves
            a token that lasts 90 days. There&apos;s nothing to configure: the CLI already points at
            Prepare Loop. Revoke the token from <b className="font-medium">Settings → CLI access</b>
            , or with <code className={code}>prepareloop logout</code>.
          </p>
          <p className={p}>
            Each account you sign in to is saved under its email and becomes the current one. Signed
            in to more than one? <code className={code}>prepareloop profile list</code> shows them
            and <code className={code}>prepareloop profile use you@example.com</code> switches;{" "}
            <code className={code}>--profile you@example.com</code> picks one for a single command.
          </p>
          <p className="text-mk-muted text-[13.5px] leading-relaxed">
            Running your own copy of the app? Sign in to it with{" "}
            <code className={code}>prepareloop login --url http://localhost:3000</code>. For
            scripts, <code className={code}>PREPARELOOP_URL</code> and{" "}
            <code className={code}>PREPARELOOP_TOKEN</code> override everything.
          </p>
        </Section>

        <Section id="prep" title="Your prep">
          <p className={p}>
            Log how an attempt went and the next review is scheduled for you. It also ticks off the
            matching task in today&apos;s plan.
          </p>
          <Terminal
            lines={[
              '$ prepareloop attempt "merge intervals" clean --minutes 18',
              "Logged Merge Intervals. Next review on 2026-12-01. Plan task done.",
              "",
              "$ prepareloop revision",
              "title                    difficulty  last   last attempt  patterns",
              "Coin Change              medium      clean  2026-11-21    Dynamic Programming",
              "Top K Frequent Elements  medium      clean  2026-11-17    Heaps",
              "Valid Anagram            easy        clean  2026-11-10    Arrays & Hashing",
            ]}
          />
          <p className={p}>
            The result is <code className={code}>clean</code>, <code className={code}>hints</code>{" "}
            or <code className={code}>failed</code>. More you&apos;ll use often:
          </p>
          <Terminal
            lines={[
              '$ prepareloop problems add "LRU Cache" --difficulty medium --patterns "Linked Lists"',
              '$ prepareloop concepts review "caching" --confidence 4',
              '$ prepareloop practice log "Design a URL shortener" --rating 3 --missed "analytics"',
              "$ prepareloop plan done <task>",
              "$ prepareloop plan regenerate --budget 90",
              "$ prepareloop stats",
            ]}
          />
        </Section>

        <Section id="search" title="Your job search">
          <Terminal
            lines={[
              '$ prepareloop applications add Stripe "Backend Engineer" --source referral --follow-up +7d',
              "$ prepareloop interviews add stripe --round system_design --date fri --time 14:00",
              "$ prepareloop interviews list",
              "date              company  role                  round          outcome",
              "2026-11-26 14:00  Ramp     Senior SWE, Payments  dsa            pending",
              "2026-11-30 11:00  Vantage  Senior SWE            other          pending",
              "2026-12-02 16:30  Corvid   Backend Engineer      system_design  pending",
            ]}
          />
          <p className={p}>
            Dates take <code className={code}>today</code>, a weekday like{" "}
            <code className={code}>fri</code>, an offset like <code className={code}>+7d</code>, or{" "}
            <code className={code}>YYYY-MM-DD</code>, in your time zone. Contacts, companies, STAR
            stories, mock interviews and offers have their own groups, each with{" "}
            <code className={code}>list</code>, <code className={code}>add</code> and{" "}
            <code className={code}>update</code>.
          </p>
        </Section>

        <Section id="agents" title="With your coding agent">
          <p className={p}>
            <code className={code}>prepareloop skill install</code> finds every coding agent on your
            computer and adds the skill to each. To install for just one, add its flag:
          </p>
          <div className="border-mk-line overflow-hidden rounded-xl border">
            <table className="w-full text-left text-[14px]">
              <thead className="bg-mk-card-2 text-mk-muted text-[12px]">
                <tr>
                  <th className="px-3.5 py-2 font-medium">Agent</th>
                  <th className="px-3.5 py-2 font-medium">Just this one</th>
                  <th className="hidden px-3.5 py-2 font-medium sm:table-cell">Installs to</th>
                </tr>
              </thead>
              <tbody>
                {AGENT_NAMES.map((a) => (
                  <tr key={a} className="border-mk-line border-t align-top">
                    <td className="px-3.5 py-2.5 font-medium">
                      {a === "agents" ? "Others" : AGENTS[a].label}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <code className="font-mono text-[12.5px] break-words">--agent {a}</code>
                    </td>
                    <td className="text-mk-muted hidden px-3.5 py-2.5 font-mono text-[12.5px] sm:table-cell">
                      {AGENTS[a].shown}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={p}>
            Then open the agent anywhere and ask in your own words. It answers by running the CLI
            for you, so it sees and changes only what you could, and asks only when it can&apos;t
            decide — say, when a name matches two records.
          </p>
          <ul className="text-mk-ink-2 flex flex-col gap-2 text-[15px]">
            {[
              "What should I do today?",
              "Log two sum, solved clean in 25 minutes.",
              "Add the Stripe backend role — Priya referred me.",
              "I have a Ramp onsite Thursday. What should I prep, and which stories fit?",
              "How did this week go compared to my plan?",
            ].map((q) => (
              <li key={q} className="border-mk-line bg-mk-card-2 rounded-lg border px-3.5 py-2.5">
                “{q}”
              </li>
            ))}
          </ul>
          <p className={p}>
            Agent not listed? Any agent that reads skills works:{" "}
            <code className={code}>prepareloop skill install --dir &lt;its skills folder&gt;</code>.
            Add <code className={code}>--project</code> to install for one repository, and{" "}
            <code className={code}>prepareloop skill path --agent &lt;name&gt;</code> shows where
            it&apos;s installed and whether it&apos;s current.
          </p>
        </Section>

        <Section id="scripting" title="Scripting">
          <p className={p}>
            Add <code className={code}>--json</code> to any command for one JSON document:{" "}
            <code className={code}>{'{ "ok": true, "data": … }'}</code>, or{" "}
            <code className={code}>{'{ "ok": false, "error": { "code", "message" } }'}</code>.{" "}
            <code className={code}>--quiet</code> prints nothing on success, and{" "}
            <code className={code}>--yes</code> skips the question before anything destructive.
          </p>
          <table className="border-mk-line w-full max-w-md overflow-hidden rounded-lg border text-[14px]">
            <thead className="bg-mk-card-2 text-mk-muted text-left text-[12px]">
              <tr>
                <th className="px-3 py-2 font-medium">Exit code</th>
                <th className="px-3 py-2 font-medium">Meaning</th>
              </tr>
            </thead>
            <tbody>
              {EXIT_CODES.map(([n, meaning]) => (
                <tr key={n} className="border-mk-line border-t">
                  <td className="px-3 py-2 font-mono tabular-nums">{n}</td>
                  <td className="text-mk-ink-2 px-3 py-2">{meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section id="trouble" title="When something's off">
          <Terminal lines={["$ prepareloop doctor", "$ prepareloop upgrade"]} />
          <p className={p}>
            <code className={code}>doctor</code> checks the app is reachable, the token works and
            the skill is current, and says how to fix what isn&apos;t.{" "}
            <code className={code}>upgrade</code> installs the newest CLI and refreshes the skill.
            Still stuck?{" "}
            <Link href="/bug-report" className="text-mk-ember underline underline-offset-4">
              Report a bug
            </Link>{" "}
            from the app.
          </p>
          <div className="mt-2">
            <Link href="/install" className={ctaSolid}>
              Install the CLI
            </Link>
          </div>
        </Section>
      </article>
    </div>
  );
}
