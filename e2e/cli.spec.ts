import { execFile } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";
import { E2E_CLI_EMAIL, E2E_CLI_TOKEN } from "./global-setup";

/**
 * The real, built `prepareloop` binary against the production build of the app.
 * Build it first: `npm run cli:build`.
 */
const BIN = path.join(process.cwd(), "cli/dist/prepareloop.js");

test.describe("prepareloop CLI", () => {
  test.skip(!existsSync(BIN), "run `npm run cli:build` first");

  let configDir: string;
  test.beforeAll(() => {
    configDir = mkdtempSync(path.join(tmpdir(), "prepareloop-e2e-"));
  });

  async function prepareloop(
    baseURL: string,
    args: string[],
    token: string | null = E2E_CLI_TOKEN,
  ) {
    try {
      const env = {
        PATH: process.env.PATH,
        PREPARELOOP_CONFIG_DIR: configDir,
        PREPARELOOP_URL: baseURL,
        ...(token ? { PREPARELOOP_TOKEN: token } : {}),
      } as unknown as NodeJS.ProcessEnv;
      const { stdout, stderr } = await promisify(execFile)(process.execPath, [BIN, ...args], {
        env,
      });
      return { code: 0, stdout, stderr };
    } catch (error) {
      const e = error as { code: number; stdout: string; stderr: string };
      return { code: e.code, stdout: e.stdout, stderr: e.stderr };
    }
  }

  test("whoami, today and status work with a token", async ({ baseURL }) => {
    const who = await prepareloop(baseURL!, ["whoami", "--json"]);
    expect(who.code).toBe(0);
    expect(JSON.parse(who.stdout).data.user.email).toContain(E2E_CLI_EMAIL);

    const today = await prepareloop(baseURL!, ["today", "--json"]);
    expect(today.code).toBe(0);
    const briefing = JSON.parse(today.stdout).data;
    expect(briefing.timeZone).toBe("UTC");
    expect(Array.isArray(briefing.plan.items)).toBe(true);

    const human = await prepareloop(baseURL!, ["today"]);
    expect(human.stdout).toContain("Today —");

    const status = await prepareloop(baseURL!, ["status", "--json"]);
    expect(JSON.parse(status.stdout).data).toMatchObject({ reachable: true, signedIn: true });
  });

  test("fails with the documented exit codes", async ({ baseURL }) => {
    const bad = await prepareloop(baseURL!, ["whoami", "--json"], `olp_${"x".repeat(43)}`);
    expect(bad.code).toBe(4);
    expect(JSON.parse(bad.stdout).error.code).toBe("unauthorized");

    const usage = await prepareloop(baseURL!, ["tokens", "revoke", "--json"]);
    expect(usage.code).toBe(2);

    const down = await prepareloop("http://127.0.0.1:9", ["whoami", "--json"]);
    expect(down.code).toBe(5);
  });
});
