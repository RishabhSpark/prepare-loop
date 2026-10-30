import { migrateDatabase } from "../src/db/client";

/** The release step: `npm run db:deploy`. Migrates DATABASE_URL (default offer-loop.db). */
async function main() {
  const url = process.env.DATABASE_URL ?? "offer-loop.db";
  await migrateDatabase(url);
  console.log("Database is up to date.");
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
