import { defineConfig } from "drizzle-kit";
import { dialectOf } from "./src/db/dialect";

const url = process.env.DATABASE_URL;

/** SQLite migrations. Postgres has its own: drizzle.pg.config.ts. */
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema/sqlite.ts",
  out: "./drizzle/sqlite",
  dbCredentials: { url: url && dialectOf(url) === "sqlite" ? url : "prepare-loop.db" },
});
