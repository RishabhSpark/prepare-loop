/**
 * Regenerates the CLI command reference from the CLI's own command tree: one file per
 * area for the skill, and the full reference for humans. Run with `npm run cli:docs`;
 * CI fails if the committed files are stale.
 */
import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { commandReference, referenceFiles } from "../cli/src/docs";

const dir = "skills/offer-loop/references";
for (const old of readdirSync(dir).filter((f) => f.startsWith("commands"))) rmSync(`${dir}/${old}`);
for (const [name, content] of Object.entries(referenceFiles())) {
  writeFileSync(`${dir}/${name}`, content);
  console.log(`wrote ${dir}/${name}`);
}
writeFileSync("docs/cli-reference.md", commandReference());
console.log("wrote docs/cli-reference.md");
