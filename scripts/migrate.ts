import { migrateDatabase } from "../src/db/client";

/**
 * The release step: `npm run db:deploy`. Migrates DATABASE_URL (default prepare-loop.db).
 * With a pooled Postgres URL (Neon's `-pooler` host) set DATABASE_URL_UNPOOLED too: it is
 * preferred here, because migrations should run over a direct connection.
 */
async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "prepare-loop.db";
  await migrateDatabase(url);
  console.log("Database is up to date.");
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
