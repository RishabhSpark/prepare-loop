import { eq, getTableColumns, inArray, type Table } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import type { Db } from "./client";
import * as s from "./schema";

/**
 * Full backup and restore of one user's data.
 *
 * A backup is `{ app, version, exportedAt, data: { <table>: row[] } }`. Rows omit the
 * user id and store timestamps as epoch milliseconds. Restoring replaces all of the user's
 * data: every row is validated, every id is replaced with a fresh one (so a backup can be
 * restored into any account), and the whole restore runs in one transaction.
 * Authentication data is never included.
 */

export const BACKUP_APP = "prepare-loop";
export const BACKUP_VERSION = 1;

type Link = { parent: keyof typeof OWNED; column: string };

/** Tables owned through a `user_id` column, in insert order (parents before children). */
const OWNED = {
  userSettings: s.userSettings,
  patterns: s.patterns,
  problems: s.problems,
  attempts: s.attempts,
  // The user's own lists (built-in lists have no owner). Follows aren't backed up: they
  // point at lists that may belong to someone else.
  problemLists: s.problemLists,
  sdConcepts: s.sdConcepts,
  sdConceptReviews: s.sdConceptReviews,
  sdPractices: s.sdPractices,
  sdQuestions: s.sdQuestions,
  companies: s.companies,
  applications: s.applications,
  applicationStageEvents: s.applicationStageEvents,
  contacts: s.contacts,
  interviews: s.interviews,
  interviewChecklistItems: s.interviewChecklistItems,
  stories: s.stories,
  tags: s.tags,
  mockInterviews: s.mockInterviews,
  offers: s.offers,
  dailyPlans: s.dailyPlans,
  dailyPlanItems: s.dailyPlanItems,
  weeklyReviews: s.weeklyReviews,
} satisfies Record<string, PgTable>;

/** Link tables without a user column, owned through a parent row. */
const LINKS = {
  problemPatterns: { table: s.problemPatterns, via: { parent: "problems", column: "problemId" } },
  problemListItems: {
    table: s.problemListItems,
    via: { parent: "problemLists", column: "listId" },
  },
  interviewPatterns: {
    table: s.interviewPatterns,
    via: { parent: "interviews", column: "interviewId" },
  },
  storyTags: { table: s.storyTags, via: { parent: "stories", column: "storyId" } },
  interviewStories: {
    table: s.interviewStories,
    via: { parent: "interviews", column: "interviewId" },
  },
} satisfies Record<string, { table: PgTable; via: Link }>;

type TableName = keyof typeof OWNED | keyof typeof LINKS;
const ALL: Record<TableName, PgTable> = {
  ...OWNED,
  ...Object.fromEntries(Object.entries(LINKS).map(([k, v]) => [k, v.table])),
} as unknown as Record<TableName, PgTable>;
/** Insert order: owned tables first (in order), then link tables. */
const ORDER = [...Object.keys(OWNED), ...Object.keys(LINKS)] as TableName[];

/** Reference columns that may be left empty if what they point at isn't in the backup. */
const NULLABLE_REFS = new Set(["companyId", "refId"]);

type Row = Record<string, unknown>;

function column(table: PgTable, key: string): PgColumn {
  return (getTableColumns(table) as unknown as Record<string, PgColumn>)[key]!;
}
export type Backup = {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  data: Partial<Record<TableName, Row[]>>;
};

function timestampColumns(table: Table): Set<string> {
  return new Set(
    Object.entries(getTableColumns(table))
      .filter(([, col]) => col.dataType === "date")
      .map(([key]) => key),
  );
}

function serialize(row: Row): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) {
    if (key === "userId") continue;
    out[key] = value instanceof Date ? value.getTime() : value;
  }
  return out;
}

export async function exportUserData(db: Db, userId: string, now = new Date()): Promise<Backup> {
  const data: Partial<Record<TableName, Row[]>> = {};
  for (const [name, table] of Object.entries(OWNED)) {
    const userCol = column(table, "userId");
    data[name as TableName] = (await db.select().from(table).where(eq(userCol, userId))).map((r) =>
      serialize(r as Row),
    );
  }
  for (const [name, { table, via }] of Object.entries(LINKS)) {
    const parentIds = (data[via.parent as TableName] ?? []).map((r) => r.id as string);
    const col = column(table, via.column);
    data[name as TableName] =
      parentIds.length === 0
        ? []
        : (await db.select().from(table).where(inArray(col, parentIds))).map((r) =>
            serialize(r as Row),
          );
  }
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), data };
}

const envelopeSchema = z.object({
  // Backups exported before the rebrand say "offer-loop"; they still restore.
  app: z.enum([BACKUP_APP, "offer-loop"], { error: "This isn't a Prepare Loop backup" }),
  version: z.literal(BACKUP_VERSION, { error: "Unsupported backup version" }),
  data: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BackupError";
  }
}

const isRefKey = (key: string) => key !== "userId" && key.endsWith("Id");

/** Validates a backup and builds the rows to insert for `userId`, with fresh ids. */
function prepare(raw: unknown, userId: string): Map<TableName, Row[]> {
  const parsed = envelopeSchema.safeParse(raw);
  if (!parsed.success) throw new BackupError(parsed.error.issues[0]?.message ?? "Invalid backup");
  const unknown = Object.keys(parsed.data.data).filter((k) => !(k in ALL));
  if (unknown.length > 0) throw new BackupError(`Unknown section in backup: ${unknown[0]}`);

  // Fresh ids for every row that has one.
  const ids = new Map<string, string>();
  for (const name of ORDER) {
    for (const row of parsed.data.data[name] ?? []) {
      if (typeof row.id === "string") ids.set(row.id, crypto.randomUUID());
    }
  }

  const result = new Map<TableName, Row[]>();
  for (const name of ORDER) {
    const table = ALL[name];
    const columns = getTableColumns(table);
    const stamps = timestampColumns(table);
    const schema = createInsertSchema(table);
    const rows = (parsed.data.data[name] ?? []).map((source, index) => {
      const row: Row = {};
      for (const [key, value] of Object.entries(source)) {
        if (!(key in columns) || key === "userId") continue;
        if (key === "id" && typeof value === "string") row.id = ids.get(value);
        else if (isRefKey(key) && typeof value === "string") {
          const mapped = ids.get(value);
          if (mapped) row[key] = mapped;
          else if (NULLABLE_REFS.has(key)) row[key] = null;
          else throw new BackupError(`${name} row ${index + 1} points at a missing ${key}`);
        } else if (stamps.has(key) && typeof value === "number") row[key] = new Date(value);
        else row[key] = value;
      }
      if ("userId" in columns) row.userId = userId;
      const check = schema.safeParse(row);
      if (!check.success) {
        const issue = check.error.issues[0];
        throw new BackupError(
          `${name} row ${index + 1}: ${issue?.path.join(".") || "row"} — ${issue?.message ?? "invalid"}`,
        );
      }
      return check.data as Row;
    });
    result.set(name, rows);
  }
  if ((result.get("userSettings")?.length ?? 0) > 1) {
    throw new BackupError("A backup can only contain one set of settings");
  }
  return result;
}

/** Deletes all of the user's data (children first). */
async function wipe(tx: Parameters<Parameters<Db["transaction"]>[0]>[0], userId: string) {
  for (const name of [...Object.keys(OWNED)].reverse()) {
    const table = OWNED[name as keyof typeof OWNED];
    const userCol = column(table, "userId");
    await tx.delete(table).where(eq(userCol, userId));
  }
}

/**
 * Replaces all of `userId`'s data with the backup's. Throws `BackupError` (and changes
 * nothing) if the backup is invalid. Returns the number of rows restored per section.
 */
export async function restoreUserData(
  db: Db,
  userId: string,
  raw: unknown,
): Promise<Record<string, number>> {
  const rows = prepare(raw, userId);
  await db.transaction(async (tx) => {
    await wipe(tx, userId);
    for (const name of ORDER) {
      const list = rows.get(name) ?? [];
      // Chunked to stay well under the databases' bound-parameter limits.
      for (let i = 0; i < list.length; i += 200) {
        await tx.insert(ALL[name]).values(list.slice(i, i + 200) as never);
      }
    }
  });
  return Object.fromEntries(ORDER.map((n) => [n, rows.get(n)?.length ?? 0]));
}
