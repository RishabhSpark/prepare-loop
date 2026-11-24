import { expect, test, type Page } from "@playwright/test";
import { E2E_SESSION_TOKEN } from "./global-setup";

/** Every signed-in page, including tabs. */
const PAGES = [
  "/today",
  "/dsa",
  "/lists",
  "/revision",
  "/system-design",
  "/system-design?tab=practice",
  "/applications",
  "/applications?tab=table",
  "/applications?tab=companies",
  "/applications?tab=contacts",
  "/interviews",
  "/stories",
  "/mocks",
  "/offers",
  "/dashboard",
  "/weekly-review",
  "/releases",
  "/bug-report",
  "/feature-requests",
  "/settings",
];

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("the landing page greets visitors, and the app sends them to sign in", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();

  await page.goto("/today");
  await expect(page).toHaveURL(/\/signin/);
  await expect(page.getByRole("button", { name: /Continue with/ }).first()).toBeVisible();
});

test.describe("signed in", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([
      { name: "authjs.session-token", value: E2E_SESSION_TOKEN, url: baseURL! },
    ]);
  });

  test("onboarding, then every page loads without errors", async ({ page }) => {
    const errors = collectErrors(page);

    await page.goto("/today");
    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByLabel("New problems per day").fill("2");
    for (let day = 0; day < 7; day++)
      await page.locator(`#hours-${day}`).fill(day === 0 ? "0" : "2");
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page).toHaveURL(/\/today$/);
    await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();

    for (const path of PAGES) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBeLessThan(500);
      await expect(page.locator("main"), path).toBeVisible();
      await expect(page.getByText("Something went wrong"), path).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });

  test("core flow: add a pattern and a problem, log an attempt", async ({ page }) => {
    const errors = collectErrors(page);

    await page.goto("/settings");
    await page.getByLabel("New pattern name").fill("Two Pointers");
    await page.getByLabel("New pattern name").press("Enter");
    await expect(page.locator("#patterns li input").first()).toHaveValue("Two Pointers");

    await page.goto("/dsa");
    await page.getByLabel("Title", { exact: true }).fill("Two Sum");
    await page
      .getByRole("group", { name: "Patterns" })
      .getByRole("button", { name: "Two Pointers" })
      .click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("link", { name: "Two Sum" })).toBeVisible();
    await page.getByLabel("Title", { exact: true }).fill("Valid Anagram");
    await page
      .getByRole("group", { name: "Patterns" })
      .getByRole("button", { name: "Two Pointers" })
      .click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("link", { name: "Valid Anagram" })).toBeVisible();

    // Clicking a topic chip in the filter bar filters the list and highlights the chip;
    // clicking it again clears the filter.
    const filterChip = page
      .getByRole("group", { name: "Filter by pattern" })
      .getByRole("button", { name: "Two Pointers" });
    await filterChip.click();
    await expect(page).toHaveURL(/pattern=/);
    await expect(filterChip).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("link", { name: "Two Sum" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Valid Anagram" })).toHaveCount(0);
    await page.reload();
    await expect(filterChip).toHaveAttribute("aria-pressed", "true");
    // The active topic is also preselected for the next quick-added problem.
    await expect(
      page.getByRole("group", { name: "Patterns" }).getByRole("button", { name: "Two Pointers" }),
    ).toHaveAttribute("aria-pressed", "true");
    await filterChip.click();
    await expect(page).not.toHaveURL(/pattern=/);
    await expect(page.getByRole("link", { name: "Valid Anagram" })).toBeVisible();

    await page.getByRole("link", { name: "Two Sum" }).click();

    await page.locator("label[for=log-result-clean]").click();
    await page.getByRole("button", { name: "Log attempt" }).click();
    await expect(page.getByText(/Next review on/)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("select options are readable in dark mode", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/dsa");
    await expect(page.locator("html")).toHaveClass(/dark/);
    const option = page.locator("main select option").first();
    const [color, background] = await option.evaluate((el) => {
      const style = getComputedStyle(el);
      return [style.color, style.backgroundColor];
    });
    // An explicit, theme-coloured background (not left to the browser's white popup).
    expect(background).not.toMatch(/^(rgba\(0, 0, 0, 0\)|transparent|rgb\(255, 255, 255\))$/);
    expect(background).not.toBe(color);
  });

  test("follow Blind 75 and NeetCode 150, track each, and filter back to one", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/lists");
    await expect(page.getByText(/aren.t following any list/)).toBeVisible();
    for (const title of ["Blind 75", "NeetCode 150"]) {
      await page.getByRole("button", { name: `Follow ${title}` }).click();
      await expect(page.getByText(/^Following\. Added/)).toBeVisible();
      await expect(page.getByRole("button", { name: `Follow ${title}` })).toHaveCount(0);
    }
    const following = page.getByRole("region", { name: "Following" });
    // Two Sum was solved in the core-flow test, so it counts on both lists.
    await expect(following.getByText("1/75")).toBeVisible();
    await expect(following.getByText("1/150")).toBeVisible();

    // Progress shows on Today, and topics show solved/total on the DSA chips.
    await page.goto("/today");
    await expect(page.getByText("Your lists")).toBeVisible();
    await expect(page.getByRole("link", { name: "Blind 75" })).toBeVisible();
    await page.goto("/dsa");
    await expect(
      page
        .getByRole("group", { name: "Filter by pattern" })
        .getByRole("button", { name: /Arrays & Hashing.*of \d+ solved/ }),
    ).toBeVisible();
    await page.goto("/lists");

    // Back to just Blind 75: the list page shows my status per question…
    await following.getByRole("link", { name: "Blind 75" }).click();
    await expect(page.getByRole("heading", { name: "Blind 75" })).toBeVisible();
    await expect(page.getByRole("row")).toHaveCount(76);
    await expect(page.getByRole("link", { name: "Two Sum", exact: true })).toBeVisible();

    // …and the bank can be filtered to it.
    await page.goto("/dsa?list=blind75");
    await expect(page.getByText(/^75 problems match/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Valid Sudoku", exact: true })).toHaveCount(0);
    await expect(page.getByLabel("Filter by list")).toHaveValue(/.+/);
    await page.getByLabel("Filter by list").selectOption({ label: "NeetCode 150" });
    await expect(page).toHaveURL(/list=[0-9a-f-]{36}/);
    await expect(page.getByRole("link", { name: "Valid Sudoku", exact: true })).toBeVisible();

    // Unfollowing keeps the problems.
    await page.goto("/lists");
    await following.getByRole("link", { name: "Blind 75" }).click();
    await page.getByRole("button", { name: "Unfollow" }).click();
    await expect(page.getByRole("button", { name: "Follow", exact: true })).toBeVisible();
    await page.goto("/dsa");
    await expect(page.getByText(/^1\d\d problems/)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("CLI login: approve a device code in the browser, then use the token", async ({
    page,
    request,
  }) => {
    const start = await request.post("/api/v1/auth/device", { data: { clientName: "e2e" } });
    const { data } = (await start.json()) as {
      data: { deviceCode: string; userCode: string; verificationUriComplete: string };
    };
    const pending = await request.post("/api/v1/auth/device/token", {
      data: { deviceCode: data.deviceCode },
    });
    expect(((await pending.json()) as { error: { code: string } }).error.code).toBe(
      "authorization_pending",
    );

    await page.goto(data.verificationUriComplete);
    await expect(page.getByText(data.userCode)).toBeVisible();
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText("CLI authorized")).toBeVisible();

    const done = await request.post("/api/v1/auth/device/token", {
      data: { deviceCode: data.deviceCode },
    });
    const { token } = ((await done.json()) as { data: { token: string } }).data;
    const me = await request.post("/api/v1/ops/me", {
      headers: { authorization: `Bearer ${token}` },
      data: {},
    });
    expect(me.status()).toBe(200);
    expect(((await me.json()) as { data: { onboarded: boolean } }).data.onboarded).toBe(true);

    await page.goto("/settings");
    await expect(page.getByText("CLI on e2e")).toBeVisible();
  });

  test("create, fill, arrange, publish, copy and delete my own list", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/lists");
    await page.getByRole("button", { name: "New list" }).click();
    await page.getByLabel("Title").fill("Graph drills");
    await page.getByLabel("Description").fill("Hardest graph questions");
    await page.getByRole("button", { name: "Create list" }).click();
    await expect(page.getByRole("heading", { name: "Graph drills" })).toBeVisible();
    await expect(page.getByText("Your list · 0 followers · Private")).toBeVisible();

    // A new question, then one from my bank.
    await page.getByLabel("Question title").fill("Custom Maze");
    await page.getByLabel("Question topic").fill("Graphs");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("cell", { name: "Custom Maze", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "From my bank" }).click();
    await page.getByLabel("Search my problems").fill("clone graph");
    await page.getByRole("dialog").getByText("Clone Graph").click();
    await page.getByRole("button", { name: "Add 1 to list" }).click();
    await expect(page.getByRole("link", { name: "Clone Graph", exact: true })).toBeVisible();

    // Reorder and remove.
    await page.getByRole("button", { name: "Move Clone Graph up" }).click();
    await expect(page.getByRole("row").nth(1)).toContainText("Clone Graph");
    await page.getByRole("button", { name: "Remove Custom Maze from the list" }).click();
    await expect(page.getByRole("cell", { name: "Custom Maze", exact: true })).toHaveCount(0);

    // Publish.
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Who can see it").selectOption("public");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Your list · 0 followers · Public")).toBeVisible();

    // Add to it from a problem page.
    await page.goto("/dsa?q=two+sum");
    await page.getByRole("link", { name: "Two Sum", exact: true }).click();
    await page.getByRole("button", { name: "Add to list" }).click();
    await page.getByRole("menuitem", { name: "Graph drills" }).click();
    await expect(page.getByText("Added 1 question.")).toBeVisible();

    // My list shows under "Created by you"; search finds it.
    await page.goto("/lists");
    await expect(
      page
        .getByRole("region", { name: "Created by you" })
        .getByRole("link", { name: "Graph drills" }),
    ).toBeVisible();
    await page.getByLabel("Search lists").fill("graph");
    await page.getByLabel("Search lists").press("Enter");
    await expect(page).toHaveURL(/q=graph/);
    await expect(
      page.getByRole("region", { name: "Browse" }).getByRole("link", { name: "Graph drills" }),
    ).toBeVisible();

    // Copy a built-in list.
    await page.goto("/lists");
    await page
      .getByRole("region", { name: "Browse" })
      .getByRole("link", { name: "Blind 75" })
      .click();
    await page.getByRole("button", { name: "Make a copy" }).click();
    await expect(page.getByRole("heading", { name: "Blind 75 (copy)" })).toBeVisible();
    await expect(page.getByRole("row")).toHaveCount(76);

    // Delete the copy.
    await page.getByRole("button", { name: "Delete Blind 75 (copy)" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/lists$/);
    await expect(page.getByRole("link", { name: "Blind 75 (copy)" })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("add, edit and delete my own system design question", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/system-design?tab=questions");
    await page.getByRole("button", { name: "Add question" }).click();
    await page.getByLabel("Question", { exact: true }).fill("Design a coupon system");
    await page.getByLabel("Category", { exact: true }).fill("Commerce");
    await page.getByRole("dialog").getByRole("button", { name: "Add question" }).click();
    const row = page.getByRole("listitem").filter({ hasText: "Design a coupon system" });
    await expect(row.getByText("yours")).toBeVisible();

    await row.getByRole("button", { name: "Edit Design a coupon system" }).click();
    await page.getByLabel("Question", { exact: true }).fill("Design a coupon engine");
    await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
    const renamed = page.getByRole("listitem").filter({ hasText: "Design a coupon engine" });
    await expect(renamed).toBeVisible();

    page.once("dialog", (d) => void d.accept());
    await renamed.getByRole("button", { name: "Delete Design a coupon engine" }).click();
    await expect(page.getByText("Design a coupon engine")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
  test("send a bug report and a feature request; the admin inbox stays hidden", async ({
    page,
  }) => {
    const errors = collectErrors(page);

    await page.goto("/bug-report");
    await page.getByLabel("What went wrong?").fill("Chart is blank");
    await page.getByLabel(/Steps to reproduce/).fill("Open the dashboard with no attempts yet.");
    await page.getByRole("button", { name: "Send bug report" }).click();
    const bug = page.getByRole("listitem").filter({ hasText: "Chart is blank" });
    await expect(bug).toBeVisible();
    await expect(bug.getByText("Open", { exact: true })).toBeVisible();

    await page.goto("/feature-requests");
    await page.getByLabel("What would you like?").fill("Export my plan to a calendar");
    await page
      .getByLabel(/What you're trying to do/)
      .fill("I want my daily plan in my calendar app.");
    await page.getByRole("button", { name: "Send feature request" }).click();
    await expect(
      page.getByRole("listitem").filter({ hasText: "Export my plan to a calendar" }),
    ).toBeVisible();
    // Each page lists only its own kind.
    await expect(page.getByText("Chart is blank")).toHaveCount(0);

    // Not an operator (ADMIN_EMAILS is unset here): the page shows "Not found" and nothing of
    // the inbox. (Next sends a 200 status once the layout has started streaming.)
    await page.goto("/admin/feedback");
    await expect(page.getByText("Not found")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Feedback inbox" })).toHaveCount(0);
    await expect(page.getByText("Chart is blank")).toHaveCount(0);
    expect(errors.filter((e) => !/404/.test(e))).toEqual([]);
  });
});
