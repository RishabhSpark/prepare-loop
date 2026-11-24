import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { AGENT_NAMES, AGENTS, type AgentName } from "./agents";
import { CliError } from "./errors";
import type { Io } from "./io";

export { AGENT_NAMES, AGENTS, type AgentName };

const files = async () => (await import("./skill-files")).SKILL_FILES;

/**
 * The prepare-loop agent skill, bundled into the CLI so an installed skill always matches
 * the CLI that installed it.
 */
export const SKILL_NAME = "prepare-loop";

export function agentFor(name: string | undefined): AgentName {
  const agent = (name ?? "claude").toLowerCase();
  if (agent in AGENTS) return agent as AgentName;
  throw new CliError(
    "usage",
    `Unknown agent "${name}". Choose one of: ${AGENT_NAMES.join(", ")} (or use --dir <path>).`,
  );
}

/** Where the skill goes: an agent's skills folder (Claude Code's by default), or `--dir`. */
export function skillDir(
  io: Io,
  { project, dir, agent }: { project?: boolean; dir?: string; agent?: string } = {},
) {
  if (dir) return path.resolve(dir, SKILL_NAME);
  const a = AGENTS[agentFor(agent)];
  return project ? path.resolve(a.project, SKILL_NAME) : path.join(a.user(io), SKILL_NAME);
}

/** The coding agents installed on this machine, found by the folders they create. */
export function detectAgents(io: Io): AgentName[] {
  return AGENT_NAMES.filter((agent) => AGENTS[agent].markers(io).some((m) => existsSync(m)));
}

/**
 * Where `skill install` writes: the one `--dir` or `--agent` asked for, or else every
 * coding agent it finds (Claude Code when it finds none). Agents that share a folder get
 * one copy.
 */
export function installTargets(
  io: Io,
  options: { agent?: string; project?: boolean; dir?: string },
): { agent: AgentName | null; path: string }[] {
  if (options.dir) return [{ agent: null, path: skillDir(io, options) }];
  const agents = options.agent ? [agentFor(options.agent)] : detectAgents(io);
  const targets: { agent: AgentName | null; path: string }[] = [];
  for (const agent of agents.length > 0 ? agents : (["claude"] as const)) {
    const target = skillDir(io, { ...options, agent });
    if (!targets.some((t) => t.path === target)) targets.push({ agent, path: target });
  }
  return targets;
}

/** Every agent's user-level folder that already has the skill, for `upgrade` and `doctor`. */
export async function installedSkills(io: Io) {
  const found: { agent: AgentName; path: string; state: "current" | "outdated" }[] = [];
  const seen = new Set<string>();
  for (const agent of AGENT_NAMES) {
    const target = skillDir(io, { agent });
    if (seen.has(target)) continue;
    seen.add(target);
    const state = await skillState(target);
    if (state !== "missing") found.push({ agent, path: target, state });
  }
  return found;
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
