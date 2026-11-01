import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Io } from "./io";

const files = async () => (await import("./skill-files")).SKILL_FILES;

/**
 * The prepare-loop agent skill, bundled into the CLI so an installed skill always matches
 * the CLI that installed it.
 */
export const SKILL_NAME = "prepare-loop";

/** Where the skill goes: the user's skills folder, or a project's `.claude/skills`. */
export function skillDir(io: Io, { project, dir }: { project?: boolean; dir?: string } = {}) {
  if (dir) return path.resolve(dir, SKILL_NAME);
  if (project) return path.resolve(".claude", "skills", SKILL_NAME);
  return path.join(
    io.env.CLAUDE_CONFIG_DIR || path.join(io.homedir(), ".claude"),
    "skills",
    SKILL_NAME,
  );
}

export async function installSkill(target: string): Promise<string[]> {
  // Replace, so files dropped from a newer version don't linger.
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  const written: string[] = [];
  for (const [rel, content] of Object.entries(await files())) {
    const file = path.join(target, rel);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
    written.push(file);
  }
  return written;
}

/** "current", "outdated" (installed but different from this CLI's), or "missing". */
export async function skillState(target: string): Promise<"current" | "outdated" | "missing"> {
  const file = path.join(target, "SKILL.md");
  if (!existsSync(file)) return "missing";
  return Object.entries(await files()).every(([rel, content]) => {
    const f = path.join(target, rel);
    return existsSync(f) && readFileSync(f, "utf8") === content;
  })
    ? "current"
    : "outdated";
}
