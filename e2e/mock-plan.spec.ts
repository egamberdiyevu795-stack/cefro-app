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
  // The score card comes first, the plan right under it (not above the score), then the four parts.
  const [p, l, rows] = [await plan.boundingBox(), await page.getByTestId("mock-level").boundingBox(), await page.getByTestId("mock-parts").boundingBox()];
  expect(l!.y).toBeLessThan(p!.y);
  expect(p!.y).toBeLessThan(rows!.y);
  await expect(page.getByTestId("plan-next")).toHaveText(/^(B1|B2|C1) gacha \d+ ball$/);
  const good = page.getByTestId("plan-good"); // one line: "Part 1.1 · 1.2 · 2: maqsadda"
  await expect(good).toHaveText(/^Part [\d.]+( · [\d.]+)*: maqsadda$/);
  await expect(good.getByTestId("plan-lessons")).toHaveCount(0); // parts on target have no lesson
  await expect(plan.getByTestId("reason-flag")).toHaveCount(0); // "Bu noto’g’ri" stays on each part page
  // The teacher report replaces the per-part steps on the mock page (task C, 21 Dec): ONE card, its title names the part;
  // its lesson button opens that part's course page at the lesson; the other parts' problems are collapsed, each named.
  await expect(page.getByTestId("plan-steps")).toHaveCount(0);
  const report = page.getByTestId("teacher-report");
  await expect(report).toHaveCount(1);
  await expect(report.getByRole("heading")).toHaveText(/^Part [\d.]+ · Asosiy to‘siq$/);
  await expect(report.getByRole("link", { name: /^\d+-dars: / }).first()).toHaveAttribute("href", /dars=part-.*mock=1|mock=1.*dars=part-/);
  for (const item of await report.locator("[data-report-item]").all()) await expect(item.getByRole("button")).toHaveText(/^Part [\d.]+ · /);
  await expect(page.getByTestId("mock-fix")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await audit(page, 1);
  await page.screenshot({ path: "test-results/mock-plan/plan-360.png", fullPage: true });
});

test("a weak part's own page: 'Nega X, Y emas?' with the lesson button, 'Bu noto’g’ri' and the ladder line", async ({ page }) => {
  await page.goto(RESULT);
  const label = (await page.getByTestId("teacher-report").getByRole("heading").innerText())!;
  const part = label.match(/^Part ([\d.]+)/)![1];
  await page.getByTestId("part-details").nth(["1.1", "1.2", "2", "3"].indexOf(part)).click();
  const card = page.getByTestId("explanation");
  await expect(card.getByRole("heading", { name: /^Nega \d, \d emas\?$/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Asosiy tuzatish" })).toHaveCount(0);
  // Right under the score, above the questions / points and the answer details.
  const cardBox = await card.boundingBox();
  const below = page.getByRole("heading", { name: /^(Savollar|Fikrlaringiz)$/ }).first();
  expect(cardBox!.y).toBeLessThan((await below.boundingBox())!.y);
  // The teacher report sits above it: the main problem open, at most 2 more collapsed; the lesson button names the lesson
  // ("1-dars: Ikki sir") and opens the part's course page at it; point codes never show.
  const report = page.getByTestId("teacher-report");
  await expect(report).toBeVisible();
  expect((await report.boundingBox())!.y).toBeLessThan(cardBox!.y);
  expect(await report.locator("[data-report-item]").count()).toBeLessThanOrEqual(2);
  const lesson = report.getByRole("link", { name: /^\d+-dars: / }).first();
  await expect(lesson).toHaveAttribute("href", /dars=part-/);
  expect(await report.innerText()).not.toMatch(/\b[FA][1-3]\b/);
  expect(await card.innerText()).not.toMatch(/\b[FA][1-3]\b/);
  expect(await card.getByTestId("explanation-reasons").locator("[data-reason]").count()).toBeLessThanOrEqual(2);
  await expect(card.getByTestId("explanation-ladder")).toBeVisible();
  // "Bu noto’g’ri" is stored (demo: only the thank-you shows, nothing is sent).
  await card.getByTestId("reason-flag").first().click();
  await expect(card.getByTestId("reason-flag-thanks")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/mock-plan/part-explanation-360.png", fullPage: true });
});
