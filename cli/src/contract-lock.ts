import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { CONTRACT_VERSION, OPERATIONS, type Operation } from "../../src/api/contract";

/**
 * `cli/contract.lock.json` fingerprints what the CLI speaks: the contract version, every
 * operation (name, access, input schema) and the bundled skill. It changes whenever the
 * API contract or the skill does, which (a) forces a CONTRACT_VERSION bump when operations
 * change, and (b) puts a file under cli/ in the commit, so release-please ships a new CLI.
 * Regenerate with `npm run cli:docs`.
 */

export const LOCK_FILE = path.join("cli", "contract.lock.json");

export type ContractLock = { contract: number; operations: string; skill: string };

const sha = (value: string) => createHash("sha256").update(value).digest("hex").slice(0, 16);

function filesUnder(dir: string): string[] {
  return readdirSync(dir)
    .flatMap((name) => {
      const p = path.join(dir, name);
      return statSync(p).isDirectory() ? filesUnder(p) : [p];
    })
    .sort();
}

export function computeLock(root = process.cwd()): ContractLock {
  const operations = OPERATIONS.map((o) => o as Operation)
    .map((o) => ({
      name: o.name,
      access: o.access,
      input: z.toJSONSchema(o.input, { io: "input", unrepresentable: "any" }),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const skillDir = path.join(root, "skills", "prepare-loop");
  // POSIX separators, so the hash is the same on Windows as on CI.
  const skill = filesUnder(skillDir)
    .map((f) => ({ f, rel: path.relative(skillDir, f).split(path.sep).join("/") }))
    .sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0))
    .map(({ f, rel }) => `${rel}\n${readFileSync(f, "utf8")}`)
    .join("\n\u0000\n");
  return {
    contract: CONTRACT_VERSION,
    operations: sha(JSON.stringify(operations)),
    skill: sha(skill),
  };
}
