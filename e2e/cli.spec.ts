import { execFile } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";
import { E2E_CLI_EMAIL, E2E_CLI_TOKEN } from "./global-setup";

/**
 * The real, built `offerloop` binary against the production build of the app.
 * Build it first: `npm run cli:build`.
 */
const BIN = path.join(process.cwd(), "cli/dist/offerloop.js");

test.describe("offerloop CLI", () => {
  test.skip(!existsSync(BIN), "run `npm run cli:build` first");

  let configDir: string;
  test.beforeAll(() => {
    configDir = mkdtempSync(path.join(tmpdir(), "offerloop-e2e-"));
  });

  async function offerloop(baseURL: string, args: string[], token: string | null = E2E_CLI_TOKEN) {
    try {
      const env = {
        PATH: process.env.PATH,
        OFFERLOOP_CONFIG_DIR: configDir,
        OFFERLOOP_URL: baseURL,
        ...(token ? { OFFERLOOP_TOKEN: token } : {}),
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
    const who = await offerloop(baseURL!, ["whoami", "--json"]);
    expect(who.code).toBe(0);
    expect(JSON.parse(who.stdout).data.user.email).toContain(E2E_CLI_EMAIL);

    const today = await offerloop(baseURL!, ["today", "--json"]);
    expect(today.code).toBe(0);
    const briefing = JSON.parse(today.stdout).data;
    expect(briefing.timeZone).toBe("UTC");
    expect(Array.isArray(briefing.plan.items)).toBe(true);

    const human = await offerloop(baseURL!, ["today"]);
    expect(human.stdout).toContain("Today —");

    const status = await offerloop(baseURL!, ["status", "--json"]);
    expect(JSON.parse(status.stdout).data).toMatchObject({ reachable: true, signedIn: true });
  });

  test("fails with the documented exit codes", async ({ baseURL }) => {
    const bad = await offerloop(baseURL!, ["whoami", "--json"], `olp_${"x".repeat(43)}`);
    expect(bad.code).toBe(4);
    expect(JSON.parse(bad.stdout).error.code).toBe("unauthorized");

    const usage = await offerloop(baseURL!, ["tokens", "revoke", "--json"]);
    expect(usage.code).toBe(2);

    const down = await offerloop("http://127.0.0.1:9", ["whoami", "--json"]);
    expect(down.code).toBe(5);
  });
});
