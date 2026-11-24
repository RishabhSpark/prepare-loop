/** Shared by seed.ts and capture.ts: where the demo account lives and how to sign in as it. */
export const DEMO_DB = process.env.DEMO_DATABASE ?? "prepare-loop-demo.db";
export const DEMO_SESSION_TOKEN = "demo-screenshots-session";
/** An API token for the same user, so the docs' CLI examples can be run for real. */
export const DEMO_CLI_TOKEN = `olp_demoli${"D".repeat(37)}`;
