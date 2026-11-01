import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { commandReference, referenceFiles } from "./docs";
import { installSkill, SKILL_NAME, skillState } from "./skill";
import { SKILL_FILES } from "./skill-files";
import { makeCli } from "./test-harness";

const SKILL_SRC = path.join(process.cwd(), "skills", SKILL_NAME);

function filesUnder(dir: string, base = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory()
      ? filesUnder(p, base)
      : [path.relative(base, p).split(path.sep).join("/")];
  });
}

describe("the prepare-loop skill", () => {
  const dirs: string[] = [];
  const temp = () => {
    const d = mkdtempSync(path.join(tmpdir(), "skill-"));
    dirs.push(d);
    return d;
  };
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it("bundles exactly the files in skills/prepare-loop, unchanged", () => {
    expect(Object.keys(SKILL_FILES).sort()).toEqual(filesUnder(SKILL_SRC).sort());
    for (const [rel, content] of Object.entries(SKILL_FILES)) {
      expect(content, rel).toBe(readFileSync(path.join(SKILL_SRC, rel), "utf8"));
    }
  });

  it("follows the Agent Skills spec", () => {
    const md = SKILL_FILES["SKILL.md"]!;
    const front = /^---\n([\s\S]*?)\n---\n/.exec(md)?.[1] ?? "";
    const field = (key: string) => new RegExp(`^${key}: (.+)$`, "m").exec(front)?.[1]?.trim();
    expect(field("name")).toBe(SKILL_NAME);
    expect(SKILL_NAME).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    const description = field("description") ?? "";
    expect(description.length).toBeGreaterThan(50);
    expect(description.length).toBeLessThanOrEqual(1024);
    expect((field("compatibility") ?? "").length).toBeLessThanOrEqual(500);
    // Keep the always-loaded part small; details live in references/, one level deep.
    expect(md.split("\n").length).toBeLessThan(150);
    for (const link of md.matchAll(/\]\(([^)#]+)(#[^)]*)?\)/g)) {
      const target = link[1]!;
      if (/^https?:/.test(target)) continue;
      expect(SKILL_FILES[target], `SKILL.md links to ${target}`).toBeDefined();
      expect(target.split("/").length).toBeLessThanOrEqual(2);
    }
  });

  it("has an up-to-date generated command reference (run `npm run cli:docs`)", () => {
    for (const [name, content] of Object.entries(referenceFiles())) {
      expect(readFileSync(path.join(SKILL_SRC, "references", name), "utf8"), name).toBe(content);
    }
    expect(readFileSync(path.join(process.cwd(), "docs", "cli-reference.md"), "utf8")).toBe(
      commandReference(),
    );
  });

  it("installs, reports its state, and replaces an older copy", async () => {
    const target = path.join(temp(), SKILL_NAME);
    expect(await skillState(target)).toBe("missing");
    await installSkill(target);
    expect(await skillState(target)).toBe("current");
    writeFileSync(path.join(target, "SKILL.md"), "old");
    writeFileSync(path.join(target, "stale.md"), "dropped in a later version");
    expect(await skillState(target)).toBe("outdated");
    await installSkill(target);
    expect(await skillState(target)).toBe("current");
    expect(filesUnder(target)).not.toContain("stale.md");
  });

  it("prepareloop skill install / path, and doctor notices a missing skill", async () => {
    const home = temp();
    const cli = makeCli({
      CLAUDE_CONFIG_DIR: path.join(home, ".claude"),
      PREPARELOOP_URL: "http://127.0.0.1:9",
    });
    try {
      const before = await cli("doctor", "--json");
      const check = before.json.data.checks.find((c: { name: string }) => c.name === "Agent skill");
      expect(check).toMatchObject({ status: "warn", fix: "prepareloop skill install" });

      const installed = await cli("skill", "install", "--json");
      expect(installed.json.data.path).toBe(path.join(home, ".claude", "skills", SKILL_NAME));
      const state = await cli("skill", "path", "--json");
      expect(state.json.data.state).toBe("current");

      const custom = await cli("skill", "install", "--dir", path.join(home, "agents"), "--json");
      expect(custom.json.data.path).toBe(path.join(home, "agents", SKILL_NAME));
    } finally {
      cli.cleanup();
    }
  });
});
