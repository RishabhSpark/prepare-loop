import "server-only";
import { ApiError } from "./errors";

/**
 * Finds the one item a user means by `query`: an exact id, else an exact name (any case),
 * else a unique partial match. Never guesses: several matches is an `ambiguous` error that
 * lists them, none is `not_found`.
 */
export function pickOne<T>(
  items: T[],
  query: string,
  what: string,
  {
    id,
    names,
    describe,
    partial = true,
  }: {
    id: (item: T) => string;
    names: (item: T) => string[];
    describe: (item: T) => Record<string, unknown>;
    /** Allow a unique partial match (default). Off when a miss should mean "create one". */
    partial?: boolean;
  },
): T {
  const q = query.trim().toLowerCase();
  const byId = items.find((i) => id(i) === query.trim());
  if (byId) return byId;
  if (q === "") throw new ApiError("invalid_input", `Say which ${what}`);
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  const exact = items.filter((i) => names(i).some((n) => norm(n) === q));
  const candidates =
    exact.length > 0 || !partial
      ? exact
      : items.filter((i) => names(i).some((n) => norm(n).includes(q)));
  if (candidates.length === 1) return candidates[0]!;
  if (candidates.length === 0) throw new ApiError("not_found", `No ${what} matches "${query}"`);
  throw new ApiError(
    "ambiguous",
    `"${query}" matches ${candidates.length} ${what}s; use one of these ids`,
    {
      candidates: candidates.slice(0, 10).map((c) => ({ id: id(c), ...describe(c) })),
    },
  );
}
