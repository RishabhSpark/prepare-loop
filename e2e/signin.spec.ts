import { expect, test, type Page } from "@playwright/test";

/** Clicks a provider's button and returns the authorization URL it sends the browser to. */
async function startSignIn(page: Page, provider: "Google" | "GitHub", host: string) {
  const authorization = page.waitForRequest((r) => r.url().startsWith(`https://${host}/`));
  // Never actually leave the app.
  await page.route(`https://${host}/**`, (route) => route.abort());
  await page.goto("/signin");
  await page.getByRole("button", { name: `Continue with ${provider}` }).click();
  return new URL((await authorization).url());
}

test("Google sign-in always offers the account chooser", async ({ page }) => {
  const url = await startSignIn(page, "Google", "accounts.google.com");
  expect(url.searchParams.get("prompt")).toBe("select_account");
  expect(url.searchParams.get("scope")).toBe("openid profile email");
  expect(url.searchParams.get("redirect_uri")).toMatch(/\/api\/auth\/callback\/google$/);
});

test("GitHub sign-in always offers the account chooser", async ({ page }) => {
  const url = await startSignIn(page, "GitHub", "github.com");
  expect(url.searchParams.get("prompt")).toBe("select_account");
  expect(url.searchParams.get("scope")).toBe("read:user user:email");
});

test("a failed sign-in says why", async ({ page }) => {
  // Returning from the provider without the cookie set when sign-in started.
  await page.goto("/api/auth/callback/google?code=stale&iss=https%3A%2F%2Faccounts.google.com");
  await expect(page).toHaveURL(/\/signin\?error=Configuration&reason=cookie/);
  await expect(page.locator("p[role=alert]")).toContainText("didn't send back its sign-in cookie");
});

test("an unknown reason falls back to the generic message", async ({ page }) => {
  await page.goto("/signin?error=Configuration&reason=nonsense");
  await expect(page.locator("p[role=alert]")).toHaveText("Sign-in failed. Please try again.");
});
