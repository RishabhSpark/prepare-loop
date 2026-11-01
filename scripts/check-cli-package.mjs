// Fails if the npm package would publish anything but the CLI bundle and its docs.
// Run after `npm run cli:build`: `node scripts/check-cli-package.mjs`.
import { execFileSync } from "node:child_process";

const ALLOWED = new Set(["package.json", "README.md", "CHANGELOG.md", "dist/prepareloop.js"]);
const MAX_BYTES = 5 * 1024 * 1024;

const [pack] = JSON.parse(
  execFileSync("npm", ["pack", "--dry-run", "--json"], { cwd: "cli", encoding: "utf8" }),
);
const files = pack.files.map((f) => f.path);
const unexpected = files.filter((f) => !ALLOWED.has(f));
const problems = [
  ...unexpected.map((f) => `unexpected file in the package: ${f}`),
  ...(files.includes("dist/prepareloop.js")
    ? []
    : ["dist/prepareloop.js is missing (run npm run cli:build)"]),
  ...(pack.unpackedSize > MAX_BYTES
    ? [`package is ${pack.unpackedSize} bytes (limit ${MAX_BYTES})`]
    : []),
];
if (problems.length > 0) {
  for (const p of problems) console.error(`::error::${p}`);
  process.exit(1);
}
console.log(`${pack.name}@${pack.version}: ${files.join(", ")} (${pack.size} bytes packed)`);
