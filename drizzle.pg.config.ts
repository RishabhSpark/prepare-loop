import { defineConfig } from "drizzle-kit";

/** Postgres migrations. SQLite has its own: drizzle.config.ts. */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/pg.ts",
  out: "./drizzle/pg",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
