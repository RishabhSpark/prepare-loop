/**
 * Takes the product screenshots used by the landing page and the README, from the demo
 * account that `seed.ts` creates. Start the app on that database first:
 *
 *   npm run screenshots:seed
 *   DATABASE_URL=prepare-loop-demo.db npm run dev     (in another terminal)
 *   npm run screenshots:capture                       (BASE_URL defaults to localhost:3000)
 *
 * Writes src/assets/screenshots/<name>-<light|dark>.png at 2x; the landing page imports them from
 * there and the README links them. Set CHROME_PATH to use an installed Chrome instead of
 * Playwright's own Chromium.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { DEMO_SESSION_TOKEN } from "./demo";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = path.join(process.cwd(), "src", "assets", "screenshots");

/**
 * What to capture. Whole-window shots show the app as you'd see it, sidebar and all. Shots
 * with `main` keep only the page itself, taken in a narrower window so the text stays
 * readable when the landing page shows them in a half-width column.
 */
const SHOTS: { name: string; route: string; width: number; height: number; main?: boolean }[] = [
  { name: "today", route: "/today", width: 1440, height: 900 },
  // The same page on a phone, for the landing page's hero on small screens.
  { name: "today-phone", route: "/today", width: 390, height: 844 },
  { name: "applications", route: "/applications", width: 1440, height: 760, main: true },
  { name: "revision", route: "/revision", width: 940, height: 900, main: true },
  { name: "dashboard", route: "/dashboard", width: 940, height: 1000, main: true },
  { name: "interviews", route: "/interviews", width: 940, height: 760, main: true },
];

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  );
  for (const theme of ["light", "dark"] as const) {
    for (const shot of SHOTS) {
      const context = await browser.newContext({
        viewport: { width: shot.width, height: shot.height },
        deviceScaleFactor: 2,
        colorScheme: theme,
        reducedMotion: "reduce",
      });
      await context.addCookies([
        { name: "authjs.session-token", value: DEMO_SESSION_TOKEN, url: BASE_URL },
      ]);
      await context.addInitScript((t) => localStorage.setItem("theme", t), theme);
      const page = await context.newPage();
      await page.goto(BASE_URL + shot.route, { waitUntil: "networkidle" });
      // The Next.js dev indicator and toasts aren't part of the product.
      await page.addStyleTag({
        content: "nextjs-portal, [data-sonner-toaster] { display: none !important; }",
      });
      await page.waitForTimeout(400);
      const file = path.join(OUT, `${shot.name}-${theme}.png`);
      if (shot.main) {
        // The page itself, cut at the window's height so tall pages keep their top.
        const box = (await page.locator("main").boundingBox())!;
        await page.screenshot({
          path: file,
          clip: {
            x: box.x,
            y: box.y,
            width: box.width,
            height: Math.min(box.height, shot.height - box.y),
          },
        });
      } else {
        await page.screenshot({ path: file });
      }
      console.log("wrote", path.relative(process.cwd(), file));
      await context.close();
    }
  }
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
