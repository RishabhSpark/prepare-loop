import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3210);
// The database for this run: a fresh SQLite file by default, or a Postgres URL passed in
// E2E_DATABASE. Chosen once here (the config is loaded before the web server and global
// setup, and child processes inherit the variable), so nothing ever deletes a file the
// server already has open.
process.env.E2E_DATABASE ||= `e2e-${Date.now()}.db`;
const E2E_DATABASE = process.env.E2E_DATABASE;

/**
 * Browser smoke test: runs the production build against a throwaway database with a test
 * user signed in directly through the database (no OAuth provider needed).
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  expect: { timeout: 15_000 },
  timeout: 120_000,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
    // Lets a pre-installed Chromium be used locally instead of downloading one.
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: {
    // The release step first (production on Postgres doesn't migrate itself), then serve.
    // Playwright starts this before globalSetup, so the database must be ready by now.
    command: `npx tsx scripts/migrate.ts && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/signin`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      DATABASE_URL: E2E_DATABASE,
      AUTH_SECRET: "e2e-only-secret-not-used-anywhere-else-000000",
      AUTH_URL: `http://localhost:${PORT}`,
      AUTH_TRUST_HOST: "true",
      // Fake OAuth clients: enough to render the buttons and start sign-in, which the
      // sign-in tests stop at the provider's door.
      AUTH_GOOGLE_ID: "e2e-google-client.apps.googleusercontent.com",
      AUTH_GOOGLE_SECRET: "e2e-google-secret",
      AUTH_GITHUB_ID: "e2e-github-client",
      AUTH_GITHUB_SECRET: "e2e-github-secret",
    },
  },
});
