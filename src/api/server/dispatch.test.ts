import { beforeEach, describe, expect, it } from "vitest";
import { CONTRACT_VERSION, OPERATIONS } from "@/api/contract";
import { openTestDb, type Db } from "@/db/client";
import { decideDevice } from "@/db/repos/api-tokens";
import { createUser } from "@/db/test-helpers";
import { apiUser, call, op } from "./test-helpers";

describe("/api/v1", () => {
  let db: Db;
  beforeEach(async () => {
    db = await openTestDb();
  });

  it("serves a public manifest describing every operation", async () => {
    const res = await call(db, "manifest", { method: "GET" });
    expect(res.status).toBe(200);
    const data = res.json.data as {
      contract: number;
      operations: { name: string; input: object }[];
    };
    expect(data.contract).toBe(CONTRACT_VERSION);
    expect(data.operations.map((o) => o.name)).toEqual(OPERATIONS.map((o) => o.name));
    expect(res.headers.get("x-prepareloop-contract")).toBe(String(CONTRACT_VERSION));
  });

  it("requires a valid bearer token and ignores cookies", async () => {
    expect((await call(db, "ops/me")).status).toBe(401);
    expect((await call(db, "ops/me", { token: "olp_" + "a".repeat(43) })).status).toBe(401);
    const res = await call(db, "ops/me", { headers: { cookie: "authjs.session-token=whatever" } });
    expect(res.status).toBe(401);
    expect(res.json.error?.code).toBe("unauthorized");
  });

  it("answers `me` for the token's own user", async () => {
    const { userId, token } = await apiUser(db, "read", "me@example.com");
    const me = await op<{
      user: { id: string; email: string };
      onboarded: boolean;
      token: { access: string };
    }>(db, token, "me");
    expect(me.user).toMatchObject({ id: userId, email: "me@example.com" });
    expect(me.onboarded).toBe(true);
    expect(me.token.access).toBe("read");
  });

  it("rejects unknown fields, including any attempt to name a user", async () => {
    const alice = await apiUser(db);
    const bob = await apiUser(db);
    const res = await call(db, "ops/me", { token: bob.token, body: { userId: alice.userId } });
    expect(res.status).toBe(400);
    expect(res.json.error?.code).toBe("invalid_input");
  });

  it("keeps read-only tokens read-only", async () => {
    const reader = await apiUser(db, "read");
    const res = await call(db, "ops/tokens.revoke", { token: reader.token, body: { id: "x" } });
    expect(res.status).toBe(403);
    expect(res.json.error?.code).toBe("forbidden");
  });

  it("reports unknown operations and bad JSON clearly", async () => {
    const { token } = await apiUser(db);
    expect((await call(db, "ops/nope", { token })).json.error?.code).toBe("unknown_operation");
    const bad = await call(db, "ops/me", { token, body: [1, 2] });
    expect(bad.json.error?.code).toBe("invalid_input");
  });

  it("needs onboarding before `today`", async () => {
    const userId = await createUser(db);
    const { createApiToken } = await import("@/db/repos/api-tokens");
    const { token } = await createApiToken(db, userId, { name: "t", access: "read" });
    const res = await call(db, "ops/today", { token });
    expect(res.status).toBe(409);
    expect(res.json.error?.code).toBe("onboarding_required");
  });

  it("returns today's briefing", async () => {
    const { token } = await apiUser(db);
    const today = await op<{ date: string; plan: { items: unknown[] }; streakDays: number }>(
      db,
      token,
      "today",
    );
    expect(today.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Array.isArray(today.plan.items)).toBe(true);
    expect(today.streakDays).toBe(0);
  });

  it("logs out by revoking the calling token only", async () => {
    const a = await apiUser(db);
    const { createApiToken } = await import("@/db/repos/api-tokens");
    const second = await createApiToken(db, a.userId, { name: "other", access: "read" });
    await op(db, a.token, "auth.logout");
    expect((await call(db, "ops/me", { token: a.token })).status).toBe(401);
    expect((await call(db, "ops/me", { token: second.token })).status).toBe(200);
  });

  it("lists and revokes only the caller's tokens", async () => {
    const alice = await apiUser(db);
    const bob = await apiUser(db);
    const [aliceToken] = await op<{ id: string }[]>(db, alice.token, "tokens.list");
    const res = await call(db, "ops/tokens.revoke", {
      token: bob.token,
      body: { id: aliceToken!.id },
    });
    expect(res.json.error?.code).toBe("not_found");
    expect((await call(db, "ops/me", { token: alice.token })).status).toBe(200);
  });

  it("hands out a token through the device flow", async () => {
    const userId = await createUser(db, "dev@example.com");
    const start = await call(db, "auth/device", { body: { clientName: "my-laptop" } });
    const s = start.json.data as {
      deviceCode: string;
      userCode: string;
      verificationUriComplete: string;
    };
    expect(s.verificationUriComplete).toContain(`/cli/authorize?code=${s.userCode}`);
    const pending = await call(db, "auth/device/token", { body: { deviceCode: s.deviceCode } });
    expect(pending.json.error?.code).toBe("authorization_pending");

    await decideDevice(db, userId, s.userCode, {
      approve: true,
      access: "write",
      tokenName: "cli",
    });
    const done = await call(db, "auth/device/token", { body: { deviceCode: s.deviceCode } });
    const { token, email } = done.json.data as { token: string; email: string };
    expect(email).toBe("dev@example.com");
    expect((await call(db, "ops/me", { token })).status).toBe(200);
  });

  it("rate limits device starts per address", async () => {
    let last = 0;
    for (let i = 0; i < 31; i++) {
      last = (await call(db, "auth/device", { headers: { "x-forwarded-for": "203.0.113.9" } }))
        .status;
    }
    expect(last).toBe(429);
  });
});
