export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

/** Driver error codes for a unique-constraint violation: SQLite (libSQL) and Postgres. */
const UNIQUE_CODES = new Set(["SQLITE_CONSTRAINT_UNIQUE", "SQLITE_CONSTRAINT_PRIMARYKEY", "23505"]);

/** True if `error` (or any error it wraps — Drizzle wraps driver errors) is a unique violation. */
export function isUniqueViolation(error: unknown): boolean {
  for (let e = error, depth = 0; e && typeof e === "object" && depth < 5; depth++) {
    const { code, extendedCode, cause } = e as {
      code?: unknown;
      extendedCode?: unknown;
      cause?: unknown;
    };
    if (UNIQUE_CODES.has(String(code)) || UNIQUE_CODES.has(String(extendedCode))) return true;
    e = cause;
  }
  return false;
}
