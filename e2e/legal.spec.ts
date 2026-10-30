import { expect, test } from "@playwright/test";
import { E2E_DELETE_SESSION_TOKEN } from "./global-setup";

test("the privacy policy and terms are public, and linked from sign-in", async ({ page }) => {
  await page.goto("/signin");
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();

  await page.getByRole("link", { name: "Terms" }).click();
  await expect(page).toHaveURL(/\/terms$/);
  await expect(page.getByRole("heading", { name: "Terms of service" })).toBeVisible();
});

test.describe("deleting an account", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([
      { name: "authjs.session-token", value: E2E_DELETE_SESSION_TOKEN, url: baseURL! },
    ]);
  });

  test("needs the confirmation phrase, then removes the account and signs out", async ({
    page,
  }) => {
    await page.goto("/settings");
    const confirm = page.getByLabel(/Type .* to confirm/);
    const button = page.getByRole("button", { name: "Delete my account" });

    await confirm.fill("nope");
    await button.click();
    await expect(page.locator("#delete-account p[role=alert]")).toContainText(
      'Type "delete my account"',
    );
    await expect(page).toHaveURL(/\/settings/);

    await confirm.fill("Delete my account");
    await button.click();
    await expect(page).toHaveURL(/\/signin\?deleted=1/);
    await expect(page.getByRole("status")).toContainText("have been deleted");

    // The session went with the account.
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/signin/);
  });
});
