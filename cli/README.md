# prepareloop

The command-line interface for [Prepare Loop](https://github.com/RishabhSpark/prepare-loop), an interview prep and
job-search tracker. You can use it from a terminal, and agents (for example Claude Code) can use it
to read and update your prep: the daily plan, DSA revision, system design, applications,
interviews, stories and offers.

```bash
prepareloop login                 # approve this device in your browser
prepareloop today                 # today's plan and what's due
prepareloop today --json          # machine-readable
prepareloop --help
```

`prepareloop login` signs in to the hosted app at
[prepare-loop.vercel.app](https://prepare-loop.vercel.app). Running your own copy? Point it
there instead:

```bash
prepareloop login --url http://localhost:3000
```

Each account you sign in to is saved under its email; `prepareloop profile use <email>` switches.

The agent skill works with Claude Code, Codex, Cursor, Antigravity, Gemini CLI and GitHub
Copilot:

```bash
prepareloop skill install                   # every coding agent it finds on this machine
prepareloop skill install --agent codex     # just one: claude, codex, cursor, antigravity…
```

Requires Node.js 22 or later.
