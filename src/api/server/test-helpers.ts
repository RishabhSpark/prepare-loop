import type { OnboardingAnswers } from "@/core/settings";
import type { Db } from "@/db/client";
import { createApiToken } from "@/db/repos/api-tokens";
import { completeOnboarding } from "@/db/repos/settings";
import { createUser } from "@/db/test-helpers";
import { handleApi } from "./dispatch";

export const ANSWERS: OnboardingAnswers = {
  timeZone: "UTC",
  targetDate: null,
  minutesByWeekday: [60, 60, 60, 60, 60, 60, 60],
  dailyNewProblemGoal: 2,
};

/** An onboarded user with a token. */
export async function apiUser(db: Db, access: "read" | "write" = "write", email?: string) {
  const userId = await createUser(db, email);
  await completeOnboarding(db, userId, ANSWERS);
  const { token } = await createApiToken(db, userId, { name: "test", access });
  return { userId, token };
}

type Json = { ok: boolean; data?: unknown; error?: { code: string; message: string } };

/** Calls the API in process, the way the route handler does. */
export async function call(
  db: Db,
  path: string,
  {
    token,
    body,
    method = "POST",
    headers = {},
  }: {
    token?: string;
    body?: unknown;
    method?: string;
    headers?: Record<string, string>;
  } = {},
): Promise<{ status: number; json: Json; headers: Headers }> {
  const request = new Request(`http://localhost/api/v1/${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: method === "GET" ? undefined : body === undefined ? "" : JSON.stringify(body),
  });
  const response = await handleApi(request, path.split("/"), async () => db);
  return {
    status: response.status,
    json: (await response.json()) as Json,
    headers: response.headers,
  };
}

/** Runs an operation and returns its data, failing loudly on an error response. */
export async function op<T = unknown>(db: Db, token: string, name: string, input: object = {}) {
  const res = await call(db, `ops/${name}`, { token, body: input });
  if (!res.json.ok)
    throw new Error(`${name} failed: ${res.json.error?.code} ${res.json.error?.message}`);
  return res.json.data as T;
}
