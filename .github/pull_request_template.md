## What changes

<!-- What and why, in a few bullets. Link the issue: "Closes #123". -->

## Checklist

- [ ] Tests pass on SQLite and Postgres (`npm test`, `npm run test:pg`)
- [ ] New or changed features go through an **operation** (`src/api/contract`); server actions call `runAs`
- [ ] New operations have an isolation fixture, and `CONTRACT_VERSION` is bumped if inputs changed
- [ ] `npm run cli:docs` was run (command reference and `cli/contract.lock.json` are current)
- [ ] The agent skill (`skills/prepare-loop`) covers it, if it's something people would ask for in chat
- [ ] Schema changes have migrations for both databases (`npm run db:generate`)
