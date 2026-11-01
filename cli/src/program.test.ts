import { statSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../../src/db/client";
import { createApiToken, decideDevice, listApiTokens } from "../../src/db/repos/api-tokens";
import { completeOnboarding } from "../../src/db/repos/settings";
import { createUser } from "../../src/db/test-helpers";
import { ANSWERS } from "../../src/api/server/test-helpers";
import { makeCli, startApi, type Cli } from "./test-harness";

describe("prepareloop CLI against a real API", () => {
  let db: Db;
  let api: Awaited<ReturnType<typeof startApi>>;
  let cli: Cli;
  let userId: string;

  beforeEach(async () => {
    db = await openTestDb();
    userId = await createUser(db, "me@example.com");
    await completeOnboarding(db, userId, ANSWERS);
    api = await startApi(db);
    cli = makeCli();
  });
  afterEach(async () => {
    cli.cleanup();
    await api.close();
  });

  /** Logs in through the device flow, approving in "the browser" as `userId`. */
  async function login(access: "read" | "write" = "write", profile?: string) {
    cli.onOpenBrowser = async (url) => {
      const code = new URL(url).searchParams.get("code")!;
      await decideDevice(db, userId, code, { approve: true, access, tokenName: "cli test" });
    };
    const args = ["login", "--url", api.url, "--json"];
    if (profile) args.push("--profile", profile);
    return cli(...args);
  }

  it("logs in with the browser approval flow and stores the token privately", async () => {
    const res = await login();
    expect(res.code).toBe(0);
    expect(res.json).toMatchObject({
      ok: true,
      data: { email: "me@example.com", access: "write", profile: "dev" },
    });
    expect(res.stdout).not.toMatch(/olp_/); // the token is never printed
    expect(res.stderr).toMatch(/[A-Z]{4}-[A-Z]{4}/);
    const file = path.join(cli.dir, "credentials.json");
    if (process.platform !== "win32") expect(statSync(file).mode & 0o777).toBe(0o600);

    const who = await cli("whoami", "--json");
    expect(who.json.data.user.email).toBe("me@example.com");
  });

  it("runs operations with human and JSON output", async () => {
    await login();
    const today = await cli("today", "--json");
    expect(today.code).toBe(0);
    expect(today.json.data.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const human = await cli("today");
    expect(human.stdout).toContain("Today —");
    expect(human.stdout).toContain("Due revisions");
  });

  it("replaces the previous token on a second login", async () => {
    await login();
    await login();
    expect(await listApiTokens(db, userId)).toHaveLength(1);
  });

  it("logs out: revokes the token and forgets it", async () => {
    await login();
    const out = await cli("logout", "--json");
    expect(out.json).toEqual({ ok: true, data: { profile: "dev", signedOut: true } });
    expect(await listApiTokens(db, userId)).toHaveLength(0);
    const who = await cli("whoami", "--json");
    expect(who.code).toBe(4);
    expect(who.json.error.code).toBe("not_signed_in");
  });

  it("accepts a pasted token on stdin", async () => {
    const { token } = await createApiToken(db, userId, { name: "manual", access: "read" });
    cli.stdin = `${token}\n`;
    const res = await cli("login", "--url", api.url, "--token", "-", "--json");
    expect(res.json.data).toMatchObject({ email: "me@example.com", access: "read" });
  });

  it("maps failures to exit codes and JSON errors", async () => {
    // Read-only token trying to write → 4
    await login("read");
    const tokens = await cli("tokens", "list", "--json");
    const revoke = await cli("tokens", "revoke", tokens.json.data[0].id, "--json");
    expect(revoke.code).toBe(4);
    expect(revoke.json.error.code).toBe("forbidden");
    // Not found → 3
    await login("write");
    const missing = await cli("tokens", "revoke", "nope", "--json");
    expect(missing.code).toBe(3);
    // Usage error → 2
    const usage = await cli("tokens", "revoke", "--json");
    expect(usage.code).toBe(2);
    expect(usage.json.ok).toBe(false);
    // Unreachable → 5
    const down = await cli("whoami", "--url", "http://127.0.0.1:9", "--json");
    expect(down.code).toBe(5);
    expect(down.json.error.code).toBe("unreachable");
  });

  it("uses PREPARELOOP_URL and PREPARELOOP_TOKEN from the environment", async () => {
    const { token } = await createApiToken(db, userId, { name: "env", access: "read" });
    const envCli = makeCli({ PREPARELOOP_URL: api.url, PREPARELOOP_TOKEN: token });
    try {
      const who = await envCli("whoami", "--json");
      expect(who.json.data.user.email).toBe("me@example.com");
    } finally {
      envCli.cleanup();
    }
  });

  it("keeps separate profiles", async () => {
    await login("write", "prod");
    const status = await cli("status", "--json", "--profile", "prod");
    expect(status.json.data).toMatchObject({ profile: "prod", reachable: true, signedIn: true });
    const profiles = await cli("profile", "list", "--json");
    expect(profiles.json.data).toEqual([
      { name: "prod", url: api.url, default: "yes", signedIn: "yes" },
    ]);
    // The dev profile has no credentials of its own.
    const dev = await cli("status", "--json", "--profile", "dev");
    expect(dev.code).toBe(5); // nothing on localhost:3000 in tests
  });

  it("reports status and doctor checks", async () => {
    const before = await cli("status", "--url", api.url, "--json");
    expect(before.code).toBe(4);
    expect(before.json.data).toMatchObject({ reachable: true, signedIn: false });
    await login();
    const doctor = await cli("doctor", "--json");
    expect(doctor.code).toBe(0);
    expect(doctor.json.data.checks.map((c: { status: string }) => c.status)).not.toContain("fail");
  });
});
