import "server-only";
import { z } from "zod";
import { CONTRACT_VERSION, findOperation, OPERATIONS } from "@/api/contract";
import type { Db } from "@/db/client";
import {
  DEVICE_CODE_TTL_MS,
  DEVICE_POLL_INTERVAL_S,
  pollDevice,
  startDeviceAuthorization,
  verifyApiToken,
} from "@/db/repos/api-tokens";
import { createContext } from "./context";
import { ApiError, errorBody, toApiError } from "./errors";
import { HANDLERS } from "./handlers";
import { RateLimiter } from "./rate-limit";

/**
 * The /api/v1 entry point. Routes:
 *
 * - `GET  manifest`               every operation with its input as JSON Schema (public)
 * - `POST auth/device`            start a browser approval for `prepareloop login`
 * - `POST auth/device/token`      poll for the approved token
 * - `POST ops/<operation name>`   run an operation (Bearer token required)
 */

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Prepareloop-Contract": String(CONTRACT_VERSION),
};

const perToken = new RateLimiter(120, 60_000);
const perIp = new RateLimiter(30, 60_000);

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });
}

function fail(error: ApiError, extra: Record<string, string> = {}) {
  return json({ ...errorBody(error), contract: CONTRACT_VERSION }, error.status, extra);
}

function ok(data: unknown) {
  return json({ ok: true, data, contract: CONTRACT_VERSION });
}

function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.trim() === "") return {};
  try {
    const value: unknown = JSON.parse(text);
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  } catch {
    // fall through
  }
  throw new ApiError("invalid_input", "The request body must be a JSON object");
}

export function manifest() {
  return {
    contract: CONTRACT_VERSION,
    operations: OPERATIONS.map((o) => ({
      name: o.name,
      summary: o.summary,
      access: o.access,
      cli: o.cli,
      input: z.toJSONSchema(o.input, { io: "input", unrepresentable: "any" }),
    })),
  };
}

export async function handleApi(
  request: Request,
  path: string[],
  getDb: () => Promise<Db>,
): Promise<Response> {
  const route = path.join("/");
  try {
    if (request.method === "GET" && route === "manifest") return ok(manifest());
    if (request.method !== "POST")
      throw new ApiError("not_found", `No route ${request.method} /${route}`);

    if (route === "auth/device") {
      const wait = perIp.hit(`device:${clientIp(request)}`);
      if (wait !== null)
        return fail(new ApiError("rate_limited", "Too many requests"), {
          "Retry-After": String(wait),
        });
      const body = z
        .strictObject({ clientName: z.string().max(200).optional() })
        .parse(await readJson(request));
      const start = await startDeviceAuthorization(
        await getDb(),
        body.clientName ?? "prepareloop CLI",
      );
      const origin = publicOrigin(request);
      return ok({
        deviceCode: start.deviceCode,
        userCode: start.userCode,
        verificationUri: `${origin}/cli/authorize`,
        verificationUriComplete: `${origin}/cli/authorize?code=${start.userCode}`,
        interval: DEVICE_POLL_INTERVAL_S,
        expiresIn: DEVICE_CODE_TTL_MS / 1000,
      });
    }

    if (route === "auth/device/token") {
      const body = z
        .strictObject({ deviceCode: z.string().min(1).max(200) })
        .parse(await readJson(request));
      const result = await pollDevice(await getDb(), body.deviceCode);
      switch (result.status) {
        case "approved":
          return ok({
            token: result.token,
            access: result.access,
            expiresAt: result.expiresAt,
            email: result.email,
          });
        case "pending":
          throw new ApiError("authorization_pending", "Waiting for approval in the browser");
        case "slow_down":
          throw new ApiError("slow_down", "Polling too fast");
        case "denied":
          throw new ApiError("access_denied", "The request was denied in the browser");
        case "expired":
          throw new ApiError("expired_token", "The login code expired; run login again");
      }
    }

    const opName = route.startsWith("ops/") ? route.slice(4) : null;
    if (opName === null) throw new ApiError("not_found", `No route POST /${route}`);
    return await runOperation(request, opName, getDb);
  } catch (error) {
    return fail(toApiError(error));
  }
}

async function runOperation(request: Request, name: string, getDb: () => Promise<Db>) {
  const operation = findOperation(name);
  if (!operation) {
    throw new ApiError(
      "unknown_operation",
      `Unknown operation "${name}" — is the app older than the CLI?`,
    );
  }

  // Identity comes only from the bearer token. Cookies are never accepted here.
  const header = request.headers.get("authorization") ?? "";
  const token = /^Bearer\s+(\S+)$/i.exec(header)?.[1];
  if (!token) throw new ApiError("unauthorized", "Missing API token — run `prepareloop login`");
  const db = await getDb();
  const identity = await verifyApiToken(db, token);
  if (!identity)
    throw new ApiError(
      "unauthorized",
      "Invalid, expired or revoked token — run `prepareloop login`",
    );

  const wait = perToken.hit(identity.tokenId);
  if (wait !== null) {
    return fail(new ApiError("rate_limited", "Too many requests; slow down"), {
      "Retry-After": String(wait),
    });
  }
  if (operation.access !== "read" && identity.access !== "write") {
    throw new ApiError(
      "forbidden",
      "This token is read-only; log in again with read + write access",
    );
  }

  const body = await readJson(request);
  const { confirm, ...rest } = body;
  if (operation.access === "destructive" && confirm !== true) {
    throw new ApiError(
      "confirmation_required",
      `"${name}" deletes or replaces data; resend with confirm: true`,
    );
  }
  const input = operation.input.parse(rest);
  const handler = HANDLERS[name as keyof typeof HANDLERS] as unknown as (
    ctx: ReturnType<typeof createContext>,
    input: unknown,
  ) => Promise<unknown>;
  return ok(await handler(createContext(db, identity), input));
}

/** The origin users should open in a browser: AUTH_URL if set, else the request's. */
function publicOrigin(request: Request) {
  const configured = process.env.AUTH_URL;
  if (configured) return new URL(configured).origin;
  return new URL(request.url).origin;
}
