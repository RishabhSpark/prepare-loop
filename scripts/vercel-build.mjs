// Vercel's build command (see vercel.json). Migrates the database for production and for
// main (our staging), then builds. Pull request previews are built without migrating: they
// share the staging database, and a pull request's unmerged migration must not touch it.
import { spawnSync } from "node:child_process";

const production = process.env.VERCEL_ENV === "production";
const main = process.env.VERCEL_GIT_COMMIT_REF === "main";

function run(script) {
  const result = spawnSync("npm", ["run", script], { stdio: "inherit", shell: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (production || main) run("db:deploy");
else console.log("Pull request preview: skipping database migrations.");
run("build");
