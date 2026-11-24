<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Keeping the CLI and agent skill in step

Everything the web app can do is also an **operation** that the `prepareloop` CLI and the
`prepare-loop` agent skill use (see `docs/cli.md`). When you add or change a feature:

1. **Define or extend the operation** in `src/api/contract/` (input schema, `access`,
   `cli.command`, an example), and its handler in `src/api/server/handlers/`.
2. **Route the web through it.** Server actions parse the form and call
   `runAs(userId, "<operation>", input)`. Don't put business logic in the action.
3. **Scope everything to the caller.** Handlers get the user only from `ctx.userId`, never
   from input, and look records up through the resolvers, which only see that user's rows.
4. **Add an isolation fixture** in `src/api/server/isolation.fixtures.ts`.
5. If the input changed, **bump `CONTRACT_VERSION`** in `src/api/contract/index.ts`.
6. **Run `npm run cli:docs`**, which regenerates the command reference and
   `cli/contract.lock.json`.
7. If it's something people would ask for in chat, **add it to the skill**:
   `skills/prepare-loop/SKILL.md` (common tasks) or `references/workflows.md`.

Tests enforce steps 1–6:

- `parity.test.ts`: every action and route uses an operation.
- `isolation.test.ts`: another user can't reach or change the owner's data.
- `contract-lock.test.ts`: the contract version and lock are current.
- `skill.test.ts`: the generated references are current.
- `examples.test.ts`: every documented command runs.
