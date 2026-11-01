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

It needs a running Prepare Loop app: your own deployment, or `http://localhost:3000` in
development. Log in to more than one with profiles:

```bash
prepareloop login --profile prod --url https://prepareloop.example.com
prepareloop profile use prod
```

Requires Node.js 22 or later.
