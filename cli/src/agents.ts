import path from "node:path";
import type { Io } from "./io";

const home = (io: Io, ...parts: string[]) => path.join(io.homedir(), ...parts);

/**
 * Coding agents that read Agent Skills, and where each looks: `user` for every project,
 * `project` (relative to the current folder) for one repository. From each tool's docs.
 * `markers` are folders or files the agent creates when it's installed: `skill install`
 * with no `--agent` puts the skill into every agent it finds this way.
 * No file access or Markdown here: the website's install and docs pages import this too.
 */
export const AGENTS = {
  claude: {
    label: "Claude Code",
    /** How the user-level folder is written in docs. */
    shown: "~/.claude/skills",
    markers: (io: Io) => [io.env.CLAUDE_CONFIG_DIR || home(io, ".claude")],
    user: (io: Io) => path.join(io.env.CLAUDE_CONFIG_DIR || home(io, ".claude"), "skills"),
    project: path.join(".claude", "skills"),
  },
  codex: {
    label: "Codex",
    shown: "~/.codex/skills",
    markers: (io: Io) => [io.env.CODEX_HOME || home(io, ".codex")],
    user: (io: Io) => path.join(io.env.CODEX_HOME || home(io, ".codex"), "skills"),
    project: path.join(".agents", "skills"),
  },
  cursor: {
    label: "Cursor",
    shown: "~/.cursor/skills",
    markers: (io: Io) => [home(io, ".cursor")],
    user: (io: Io) => home(io, ".cursor", "skills"),
    project: path.join(".cursor", "skills"),
  },
  antigravity: {
    label: "Antigravity",
    shown: "~/.gemini/config/skills",
    markers: (io: Io) => [
      home(io, ".gemini", "antigravity"),
      home(io, ".gemini", "antigravity-cli"),
      home(io, ".gemini", "config"),
    ],
    user: (io: Io) => home(io, ".gemini", "config", "skills"),
    project: path.join(".agents", "skills"),
  },
  gemini: {
    label: "Gemini CLI",
    shown: "~/.gemini/skills",
    markers: (io: Io) => [home(io, ".gemini", "settings.json"), home(io, ".gemini", "skills")],
    user: (io: Io) => home(io, ".gemini", "skills"),
    project: path.join(".gemini", "skills"),
  },
  copilot: {
    label: "GitHub Copilot",
    shown: "~/.copilot/skills",
    markers: (io: Io) => [home(io, ".copilot")],
    user: (io: Io) => home(io, ".copilot", "skills"),
    project: path.join(".github", "skills"),
  },
  agents: {
    label: "agents that read the shared .agents folder",
    shown: "~/.agents/skills",
    markers: (io: Io) => [home(io, ".agents")],
    user: (io: Io) => home(io, ".agents", "skills"),
    project: path.join(".agents", "skills"),
  },
} as const;

export type AgentName = keyof typeof AGENTS;
export const AGENT_NAMES = Object.keys(AGENTS) as AgentName[];
