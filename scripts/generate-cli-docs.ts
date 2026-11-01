/**
 * Regenerates the CLI command reference from the CLI's own command tree (one file per
 * area for the skill, and the full reference for humans) and the contract lock. Run with
 * `npm run cli:docs`; tests fail if the committed files are stale.
 */
import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { computeLock, LOCK_FILE } from "../cli/src/contract-lock";
import { commandReference, referenceFiles } from "../cli/src/docs";

const dir = "skills/prepare-loop/references";
for (const old of readdirSync(dir).filter((f) => f.startsWith("commands"))) rmSync(`${dir}/${old}`);
for (const [name, content] of Object.entries(referenceFiles())) {
  writeFileSync(`${dir}/${name}`, content);
  console.log(`wrote ${dir}/${name}`);
}
writeFileSync("docs/cli-reference.md", commandReference());
console.log("wrote docs/cli-reference.md");
writeFileSync(LOCK_FILE, JSON.stringify(computeLock(), null, 2) + "\n");
console.log(`wrote ${LOCK_FILE}`);
