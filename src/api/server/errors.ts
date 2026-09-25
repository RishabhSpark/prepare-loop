import "server-only";
import { ZodError } from "zod";
import { NotFoundError, ValidationError } from "@/db/repos/errors";

export type ApiErrorCode =
  | "invalid_input"
  | "ambiguous"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "unknown_operation"
  | "confirmation_required"
  | "onboarding_required"
  | "rate_limited"
  | "upstream_error"
  | "authorization_pending"
  | "slow_down"
  | "expired_token"
  | "access_denied"
  | "internal";

const STATUS: Record<ApiErrorCode, number> = {
  invalid_input: 400,
  ambiguous: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  unknown_operation: 404,
  confirmation_required: 428,
  onboarding_required: 409,
  rate_limited: 429,
  upstream_error: 502,
  authorization_pending: 400,
  slow_down: 400,
  expired_token: 400,
  access_denied: 400,
  internal: 500,
};

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
  get status() {
    return STATUS[this.code];
  }
}

export type ApiErrorBody = {
  ok: false;
  error: {
    code: ApiErrorCode;
    message: string;
    fields?: Record<string, string>;
    [k: string]: unknown;
  };
};

/** Turns anything a handler throws into the API's error shape. Unexpected errors are hidden. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) {
      const key = issue.path.map(String).join(".") || "_";
      fields[key] ??= issue.message;
    }
    const first = error.issues[0];
    const where = first?.path.length ? `${first.path.join(".")}: ` : "";
    return new ApiError("invalid_input", `${where}${first?.message ?? "Invalid input"}`, {
      fields,
    });
  }
  if (error instanceof ValidationError) return new ApiError("invalid_input", error.message);
  if (error instanceof NotFoundError) return new ApiError("not_found", error.message);
  console.error("Unhandled API error", error);
  return new ApiError("internal", "Something went wrong on the server");
}

export function errorBody(error: ApiError): ApiErrorBody {
  return { ok: false, error: { code: error.code, message: error.message, ...error.details } };
}
