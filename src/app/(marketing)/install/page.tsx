import Link from "next/link";
import { Eyebrow, Terminal, ctaLine } from "@/components/marketing/kit";
import { AGENT_NAMES, AGENTS } from "../../../../cli/src/agents";
import { OsOnly, OsTabs } from "./os-tabs";

export const metadata = {
  title: "Install the CLI and agent skill",
  description:
    "Install the prepareloop command-line tool and the Prepare Loop agent skill for Claude Code, Codex, Cursor, Antigravity and other coding agents, on macOS, Windows or Linux.",
};

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[2.5rem_minmax(0,1fr)]">
      <span
        aria-hidden="true"
        className="border-mk-line-2 text-mk-muted grid size-8 place-items-center rounded-full border font-mono text-[13px] tabular-nums sm:size-9"
      >
        {n}
      </span>
      <div className="flex min-w-0 flex-col gap-3.5 pb-12">
        <h2 className="pt-1 text-[19px] font-semibold tracking-tight sm:text-[21px]">{title}</h2>
        {children}
      </div>
    </li>
  );
}

const p = "text-mk-ink-2 max-w-[62ch] text-[15px] leading-relaxed";
const code = "bg-mk-card-2 border-mk-line rounded border px-1 py-px font-mono text-[0.88em]";

export default function InstallPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 pt-10 pb-24 sm:px-6 sm:pt-14">
      <header className="mb-10 flex flex-col gap-4">
        <Eyebrow>Install</Eyebrow>
        <h1 className="text-[clamp(2rem,5vw,2.9rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-balance">
          The prepareloop CLI and agent skill
        </h1>
        <p className="text-mk-ink-2 max-w-[56ch] text-[16.5px] leading-relaxed">
          Everything the app does, from a terminal — and a skill that lets your coding agent (Claude
          Code, Codex, Cursor, Antigravity and others) do it for you when you ask in plain English.
          About five minutes, once.
        </p>
      </header>

      <OsTabs>
        <ol>
          <Step n={1} title="Install Node.js 22 or newer">
            <p className={p}>
              The CLI runs on Node.js. Check what you have with{" "}
              <code className={code}>node --version</code>; anything from{" "}
              <code className={code}>v22</code> up is fine and you can skip this step.
            </p>
            <OsOnly os="macos">
              <Terminal
                title="Terminal"
                lines={[
                  "# with Homebrew (or use the installer from nodejs.org)",
                  "$ brew install node",
                ]}
              />
            </OsOnly>
            <OsOnly os="windows">
              <Terminal
                title="PowerShell"
                lines={[
                  "# with winget (or use the installer from nodejs.org)",
                  "$ winget install OpenJS.NodeJS.LTS",
                  "# then close and reopen PowerShell so it finds node",
                ]}
              />
            </OsOnly>
            <OsOnly os="linux">
              <Terminal
                title="bash"
                lines={[
                  "# distro packages are often too old; nvm installs a current one, no sudo",
                  "$ curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash",
                  "$ nvm install 22",
                ]}
              />
            </OsOnly>
          </Step>

          <Step n={2} title="Install the CLI">
            <Terminal title="any terminal" lines={["$ npm install -g prepareloop"]} />
            <OsOnly os={["macos", "linux"]}>
              <p className={p}>
                An <code className={code}>EACCES</code> permission error means npm is installing
                into a system folder. Don&apos;t reach for <code className={code}>sudo</code>:
                install Node with Homebrew or nvm as above, or point npm at your home folder with{" "}
                <code className={code}>npm config set prefix ~/.npm-global</code> and add{" "}
                <code className={code}>~/.npm-global/bin</code> to your{" "}
                <code className={code}>PATH</code>.
              </p>
            </OsOnly>
            <OsOnly os="windows">
              <p className={p}>
                If PowerShell says running scripts is disabled, allow scripts you installed yourself
                with{" "}
                <code className={code}>Set-ExecutionPolicy -Scope CurrentUser RemoteSigned</code>,
                or run the CLI as <code className={code}>prepareloop.cmd</code>. Command Prompt and
                Git Bash work as they are.
              </p>
            </OsOnly>
          </Step>

          <Step n={3} title="Sign in">
            <Terminal title="any terminal" lines={["$ prepareloop login"]} />
            <p className={p}>
              That&apos;s all: the CLI already knows where Prepare Loop lives. Your browser opens on
              a page that shows a code. Check it matches the one in your terminal, choose{" "}
              <b className="font-medium">read only</b> or{" "}
              <b className="font-medium">read + write</b>, and approve. The token lasts 90 days; you
              can see and revoke it any time in <b className="font-medium">Settings → CLI access</b>
              .
            </p>
            <p className="text-mk-muted text-[13.5px] leading-relaxed">
              It&apos;s saved, readable only by you, in{" "}
              <OsOnly inline os={["macos", "linux"]}>
                <code className={code}>~/.config/prepare-loop/credentials.json</code>.
              </OsOnly>
              <OsOnly inline os="windows">
                <code className={code}>%APPDATA%\prepare-loop\credentials.json</code>.
              </OsOnly>
            </p>
          </Step>

          <Step n={4} title="Add the skill to your coding agent (optional)">
            <Terminal title="any terminal" lines={["$ prepareloop skill install"]} />
            <p className={p}>
              It finds every coding agent on your computer —{" "}
              {AGENT_NAMES.filter((a) => a !== "agents")
                .map((a) => AGENTS[a].label)
                .join(", ")}{" "}
              — and adds the skill to each, for every project. Install another agent later? Run it
              again.
            </p>
            <p className="text-mk-muted text-[13.5px] leading-relaxed">
              Only want one? Add <code className={code}>--agent codex</code> (or{" "}
              {AGENT_NAMES.filter((a) => a !== "codex").map((a, i, all) => (
                <span key={a}>
                  <code className={code}>{a}</code>
                  {i < all.length - 1 ? ", " : ""}
                </span>
              ))}
              ). For one repository only, add <code className={code}>--project</code>. Another agent
              that reads skills: <code className={code}>--dir &lt;its skills folder&gt;</code>. The
              skill ships inside the CLI, so the two never disagree.
            </p>
          </Step>

          <Step n={5} title="Check it works">
            <Terminal
              title="any terminal"
              lines={[
                "$ prepareloop doctor",
                "$ prepareloop today",
                "Today — 2026-11-24 (UTC)",
                "Streak 13 days · 54 days to 2027-01-17",
                "Behind pace: 79 in backlog needs 2.1/day, goal is 2/day.",
                "",
                "Plan (110/120 min)",
                "  ○ Prep for Ramp DSA interview 30m · interview_prep",
                "  ✓ Revise: Coin Change 15m · revision",
                "  ○ Revise: Merge Intervals 15m · revision",
              ]}
            />
            <p className={p}>
              <code className={code}>doctor</code> checks the connection, the token and the skill,
              and says how to fix anything that&apos;s wrong. Then open your coding agent anywhere
              and ask — “what should I do today?”, “log two sum, clean in 25 minutes”, “prep me for
              Thursday&apos;s Ramp onsite”.
            </p>
          </Step>
        </ol>
      </OsTabs>

      <section className="border-mk-line flex flex-col gap-3 border-t pt-10">
        <h2 className="text-[19px] font-semibold tracking-tight">Updating and removing</h2>
        <p className={p}>
          <code className={code}>prepareloop upgrade</code> installs the latest version and
          refreshes the skill for every agent you installed it for. To remove both, run{" "}
          <code className={code}>prepareloop logout</code>, then{" "}
          <code className={code}>npm uninstall -g prepareloop</code>, and delete the{" "}
          <code className={code}>prepare-loop</code> folder from your agent&apos;s skills folder.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Link href="/docs/cli" className={ctaLine}>
            How to use the CLI
          </Link>
        </div>
      </section>
    </div>
  );
}
