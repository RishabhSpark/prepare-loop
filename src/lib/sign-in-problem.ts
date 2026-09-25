import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Why a sign-in failed, in terms the person signing in can act on. Auth.js reports almost
 * every server-side failure to the browser as `error=Configuration` and only logs the real
 * cause, so the auth route records the cause here and adds it to the error redirect.
 */
export const SIGN_IN_PROBLEMS = {
  cookie:
    "Sign-in started and finished on different addresses, so the browser didn't send back its sign-in cookie. Open the app at its usual address (the one in AUTH_URL, such as http://localhost:3000 rather than 127.0.0.1) and try again.",
  client:
    "Google or GitHub rejected this app's client ID or secret. Check AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET (or the GitHub ones) against your OAuth client, then restart the app.",
  code: "The sign-in code expired or was already used. Please try again.",
  clock:
    "This computer's clock is out of sync, so the sign-in token looked invalid. Sync the clock and try again.",
  network:
    "The app couldn't reach the sign-in provider. Check the server's connection and try again.",
  database: "The app couldn't save your sign-in to its database. The server log has the details.",
  secret: "AUTH_SECRET isn't set. Add it to .env.local and restart the app.",
} as const;

export type SignInProblem = keyof typeof SIGN_IN_PROBLEMS;

export function isSignInProblem(value: unknown): value is SignInProblem {
  return typeof value === "string" && Object.hasOwn(SIGN_IN_PROBLEMS, value);
}

type ErrorLike = {
  name?: unknown;
  type?: unknown;
  code?: unknown;
  message?: unknown;
  error?: unknown;
  cause?: unknown;
};

/** The error and everything it wraps: Auth.js nests the original under `cause.err`. */
function chain(error: unknown): ErrorLike[] {
  const out: ErrorLike[] = [];
  let current: unknown = error;
  while (current && typeof current === "object" && out.length < 5) {
    const e = current as ErrorLike & { err?: unknown };
    out.push(e);
    current = e.err ?? e.cause;
  }
  return out;
}

/** Maps an Auth.js error to a problem the user can fix, or null when it isn't one we know. */
export function classifySignInError(error: unknown): SignInProblem | null {
  const links = chain(error);
  const has = (test: (e: ErrorLike) => boolean) => links.some(test);
  const text = (e: ErrorLike) => `${String(e.name ?? "")} ${String(e.message ?? "")}`;

  if (has((e) => e.type === "MissingSecret")) return "secret";
  if (has((e) => e.type === "InvalidCheck")) return "cookie";
  if (has((e) => e.error === "invalid_client" || e.error === "unauthorized_client"))
    return "client";
  if (has((e) => e.error === "invalid_grant")) return "code";
  // oauth4webapi's code for an ID token whose exp/nbf/iat is off by more than the tolerance.
  if (has((e) => e.code === "OAUTH_JWT_TIMESTAMP_CHECK_FAILED")) return "clock";
  if (has((e) => e.type === "AdapterError")) return "database";
  if (has((e) => /fetch failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EAI_AGAIN/.test(text(e)))) {
    return "network";
  }
  return null;
}

const requests = ((
  globalThis as { __signInProblems?: AsyncLocalStorage<{ problem?: SignInProblem }> }
).__signInProblems ??= new AsyncLocalStorage());

/** Called from the Auth.js logger: remembers the first recognised problem of this request. */
export function recordSignInError(error: unknown) {
  const store = requests.getStore();
  if (store && !store.problem) store.problem = classifySignInError(error) ?? undefined;
}

/**
 * Runs an Auth.js route handler and, when it redirects to the sign-in page with an error,
 * adds `reason=<problem>` so the page can say what went wrong.
 */
export async function withSignInDiagnosis(handler: () => Promise<Response>): Promise<Response> {
  const store: { problem?: SignInProblem } = {};
  const response = await requests.run(store, handler);
  const location = response.headers.get("location");
  if (!store.problem || !location) return response;

  const url = new URL(location, "http://relative.invalid");
  if (url.pathname !== "/signin" || !url.searchParams.has("error")) return response;
  url.searchParams.set("reason", store.problem);
  const absolute = url.origin !== "http://relative.invalid";

  const headers = new Headers(response.headers);
  headers.set("location", absolute ? url.href : `${url.pathname}${url.search}`);
  return new Response(response.body, { status: response.status, headers });
}
