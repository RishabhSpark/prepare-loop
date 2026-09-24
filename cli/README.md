# offerloop

The command-line interface for [Offer Loop](https://github.com/RishabhSpark/offer-loop), an interview prep and
job-search tracker. You can use it from a terminal, and agents (for example Claude Code) can use it
to read and update your prep: the daily plan, DSA revision, system design, applications,
interviews, stories and offers.

```bash
offerloop login                 # approve this device in your browser
offerloop today                 # today's plan and what's due
offerloop today --json          # machine-readable
offerloop --help
```

It needs a running Offer Loop app: your own deployment, or `http://localhost:3000` in
development. Log in to more than one with profiles:

```bash
offerloop login --profile prod --url https://offerloop.example.com
offerloop profile use prod
```

Requires Node.js 22 or later.
