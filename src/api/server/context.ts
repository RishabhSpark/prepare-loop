import "server-only";
import { resolveDate, todayFor, type ISODate } from "@/core/dates";
import type { Db } from "@/db/client";
import type { UserSettings } from "@/core/settings";
import { getSettings } from "@/db/repos/settings";
import { ApiError } from "./errors";

/**
 * What every handler receives. `userId` comes only from the verified token — handlers
 * must never take a user id from input.
 */
export type OpContext = {
  db: Db;
  userId: string;
  tokenId: string;
  access: "read" | "write";
  now: Date;
  /** The user's settings; throws `onboarding_required` if they haven't onboarded yet. */
  settings(): Promise<UserSettings>;
  /** Today in the user's time zone. */
  today(): Promise<ISODate>;
  /** Resolves a `dateInput()` value (`today`, `fri`, `+3d`, `YYYY-MM-DD`) in the user's time zone. */
  date(value: string, field?: string): Promise<ISODate>;
};

export function createContext(
  db: Db,
  identity: { userId: string; tokenId: string; access: "read" | "write" },
  now = new Date(),
): OpContext {
  let settings: Promise<UserSettings> | undefined;
  const loadSettings = () =>
    (settings ??= getSettings(db, identity.userId).then((s) => {
      if (!s) {
        throw new ApiError(
          "onboarding_required",
          "Finish onboarding in the browser first (open the app and sign in)",
        );
      }
      return s;
    }));
  const today = async () => todayFor((await loadSettings()).timeZone, now);
  return {
    db,
    ...identity,
    now,
    settings: loadSettings,
    today,
    date: async (value, field = "date") => {
      const resolved = resolveDate(value, await today());
      if (!resolved) throw new ApiError("invalid_input", `${field}: "${value}" isn't a date`);
      return resolved;
    },
  };
}
