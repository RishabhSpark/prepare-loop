export type Dialect = "sqlite" | "pg";

/** Postgres for `postgres://` / `postgresql://` URLs, SQLite (a file path) otherwise. */
export function dialectOf(url: string | undefined): Dialect {
  return url && /^postgres(ql)?:\/\//i.test(url) ? "pg" : "sqlite";
}

/**
 * The database in use, fixed at startup: `DB_DIALECT` if set (tests use it), otherwise
 * inferred from `DATABASE_URL`.
 */
export const DIALECT: Dialect =
  process.env.DB_DIALECT === "pg" || process.env.DB_DIALECT === "sqlite"
    ? process.env.DB_DIALECT
    : dialectOf(process.env.DATABASE_URL);
