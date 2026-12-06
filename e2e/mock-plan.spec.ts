import { expect, test } from "@playwright/test";
import { audit } from "./audit";

/*
 * "Sizning rejangiz" on the mock result, and "Nega X, Y emas?" on a part's own result page, at 360 px (Umid, 6 Dec).
 * Demo mode: nothing is sent to the server. Screenshots go to test-results/mock-plan/.
 */
const RESULT = "/practice/mock/demo-mock?mock=1";
test.use({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });

test.beforeEach(async ({ page }) => {
  page.on("request", (r) => expect(new URL(r.url()).pathname.startsWith("/api/"), `no API call: ${r.url()}`).toBe(false));
});

test("the plan card sits at the top: good parts ticked, weak parts in order, raw points to the next level", async ({ page }) => {
  await page.goto(RESULT);
  const plan = page.getByTestId("mock-plan");
  await expect(plan.getByRole("heading", { name: "Sizning rejangiz" })).toBeVisible();
  // The plan is the first card, above the level card.
  const [p, l] = [await plan.boundingBox(), await page.getByTestId("mock-level").boundingBox()];
  expect(p!.y).toBeLessThan(l!.y);
  await expect(page.getByTestId("plan-next")).toHaveText(/^(B1|B2|C1) gacha \d+ ball$/);
  const good = page.getByTestId("plan-good").getByRole("listitem");
  const steps = page.getByTestId("plan-steps").getByRole("listitem");
  expect(await good.count()).toBeGreaterThan(0); // parts on target are ticked, with no lesson
  for (const g of await good.all()) await expect(g.getByTestId("plan-lessons")).toHaveCount(0);
  expect(await steps.count()).toBeGreaterThan(0);
  for (const step of await steps.all()) {
    await expect(step.getByTestId("plan-reason")).toBeVisible();
    await expect(step.getByTestId("plan-lessons")).toHaveAttribute("href", /mock=1/);
    // Every weak part has a lesson: a shortcut with "Mashq qilish", or the binding-cap lesson.
    expect(await step.locator('[data-testid="reason-shortcut"], [data-testid="reason-lesson"]').count()).toBe(1);
  }
  await expect(page.getByTestId("mock-fix")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await audit(page, 1);
  await page.screenshot({ path: "test-results/mock-plan/plan-360.png", fullPage: true });
});

test("a weak part's own page: 'Nega X, Y emas?' with the lesson button, 'Bu noto‘g‘ri' and the ladder line", async ({ page }) => {
  await page.goto(RESULT);
  const weakLink = page.getByTestId("plan-steps").getByRole("listitem").first();
  const part = await weakLink.getAttribute("data-part");
  await page.getByTestId("part-details").nth(["1.1", "1.2", "2", "3"].indexOf(part!)).click();
  const card = page.getByTestId("explanation");
  await expect(card.getByRole("heading", { name: /^Nega \d, \d emas\?$/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Asosiy tuzatish" })).toHaveCount(0);
  expect(await card.getByTestId("explanation-reasons").locator("[data-reason]").count()).toBeLessThanOrEqual(2);
  await expect(card.locator('[data-testid="reason-shortcut"], [data-testid="reason-lesson"]').first()).toBeVisible();
  await expect(card.getByTestId("explanation-ladder")).toBeVisible();
  // "Bu noto‘g‘ri" is stored (demo: only the thank-you shows, nothing is sent).
  await card.getByTestId("reason-flag").first().click();
  await expect(card.getByTestId("reason-flag-thanks")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/mock-plan/part-explanation-360.png", fullPage: true });
});
