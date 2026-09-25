import { z } from "zod";
import type { ApiTokenSummary } from "@/db/repos/api-tokens";
import type { TodayBriefing } from "@/api/server/handlers/core";
import { defineOperation } from "./define";

export type Me = {
  user: { id: string; email: string | null; name: string | null };
  onboarded: boolean;
  timeZone: string | null;
  today: string | null;
  token: { id: string; access: "read" | "write" };
};

export const me = defineOperation<Me>()({
  name: "me",
  summary: "Who you're signed in as, your time zone and today's date",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["whoami"] },
});

export const today = defineOperation<TodayBriefing>()({
  name: "today",
  summary:
    "Today at a glance: plan, due revisions, follow-ups, upcoming interviews, streak and pace",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["today"] },
});

export const logout = defineOperation<{ message: string; revoked: true }>()({
  name: "auth.logout",
  summary: "Revoke the token making this request",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["logout"] },
});

export const listTokens = defineOperation<ApiTokenSummary[]>()({
  name: "tokens.list",
  summary: "Your active API tokens (never their values)",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["tokens", "list"] },
});

export const revokeToken = defineOperation<{ message: string; revoked: true }>()({
  name: "tokens.revoke",
  summary: "Revoke one of your API tokens",
  access: "write",
  input: z.strictObject({ id: z.string().min(1).describe("Token id (see tokens list)") }),
  cli: { command: ["tokens", "revoke"], positional: ["id"] },
});
