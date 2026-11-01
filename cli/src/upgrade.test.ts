import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isNewer, startUpdateCheck } from "./update-check";
import { makeCli, type Cli } from "./test-harness";

vi.mock("./version", () => ({ CLI_VERSION: "0.1.0" }));

/** A fetch that answers the npm registry with `latest` and counts calls. */
function registry(latest: string | null) {
  const calls: string[] = [];
  const fetch = (async (url: string) => {
    calls.push(String(url));
    if (latest === null) throw new Error("offline");
    return new Response(JSON.stringify({ version: latest }), { status: 200 });
  }) as unknown as typeof globalThis.fetch;
  return { fetch, calls };
}

describe("versions", () => {
  it("compares semver", () => {
    expect(isNewer("0.2.0", "0.1.9")).toBe(true);
    expect(isNewer("1.10.0", "1.9.3")).toBe(true);
    expect(isNewer("0.1.0", "0.1.0")).toBe(false);
    expect(isNewer("0.1.0-beta.1", "0.1.0")).toBe(false);
  });
});

describe("prepareloop upgrade", () => {
  let cli: Cli;
  afterEach(() => cli.cleanup());

  it("installs a newer version with npm and refreshes an installed skill", async () => {
    cli = makeCli({ CLAUDE_CONFIG_DIR: path.join("/tmp", `cc-${Date.now()}`) });
    cli.io.fetch = registry("0.3.0").fetch;
    await cli("skill", "install", "--quiet");
    const res = await cli("upgrade", "--json");
    expect(res.json.data).toMatchObject({
      previous: "0.1.0",
      current: "0.3.0",
      upgraded: true,
      skillUpdated: true,
    });
    expect(cli.execs).toEqual([
      ["npm", "install", "--global", "prepareloop@0.3.0"],
      ["prepareloop", "skill", "install", "--quiet"],
    ]);
  });

  it("does nothing when already current, and only reports with --check", async () => {
    cli = makeCli();
    cli.io.fetch = registry("0.1.0").fetch;
    expect((await cli("upgrade", "--json")).json.data).toMatchObject({
      upgraded: false,
      updateAvailable: false,
    });
    cli.io.fetch = registry("0.2.0").fetch;
    expect((await cli("upgrade", "--check", "--json")).json.data).toMatchObject({
      updateAvailable: true,
      upgraded: false,
    });
    expect(cli.execs).toEqual([]);
  });

  it("explains a failed npm install and an unreachable registry", async () => {
    cli = makeCli();
    cli.io.fetch = registry("0.2.0").fetch;
    cli.io.exec = async () => 243;
    const failed = await cli("upgrade", "--json");
    expect(failed.code).toBe(1);
    expect(failed.json.error.message).toContain("npm install -g prepareloop@latest");
    cli.io.fetch = registry(null).fetch;
    expect((await cli("upgrade", "--json")).code).toBe(5);
  });
});

describe("daily update notice", () => {
  let cli: Cli;
  afterEach(() => cli.cleanup());

  it("checks at most once a day, and says when a newer version exists", async () => {
    cli = makeCli();
    const npm = registry("0.2.0");
    cli.io.fetch = npm.fetch;
    let notice = "";
    cli.io.stderr = (s) => {
      notice += s;
    };
    await startUpdateCheck(cli.io, Date.now())();
    await startUpdateCheck(cli.io, Date.now() + 3600_000)();
    expect(npm.calls).toHaveLength(1);
    expect(notice).toContain("prepareloop 0.2.0 is available (you have 0.1.0)");
    await startUpdateCheck(cli.io, Date.now() + 25 * 3600_000)();
    expect(npm.calls).toHaveLength(2);
  });

  it("stays quiet for --json, pipes and CI, and when offline", async () => {
    cli = makeCli();
    const npm = registry("9.9.9");
    cli.io.fetch = npm.fetch;
    await cli("profile", "list", "--json"); // not interactive in tests either
    expect(npm.calls).toHaveLength(0);

    cli.io.fetch = registry(null).fetch;
    let notice = "";
    cli.io.stderr = (s) => {
      notice += s;
    };
    await startUpdateCheck(cli.io)();
    expect(notice).toBe("");
  });
});
