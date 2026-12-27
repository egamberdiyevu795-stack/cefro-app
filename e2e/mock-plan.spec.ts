import { expect, test } from "@playwright/test";
import { audit } from "./audit";

/*
 * "Sizning rejangiz" on the mock result, and the teacher report on a part's own result page, at 360 px (Umid, 6 Dec).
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

test("a weak part's own page: the teacher report alone says why and what to do, above the questions", async ({ page }) => {
  await page.goto(RESULT);
  const label = (await page.getByTestId("teacher-report").getByRole("heading").innerText())!;
  const part = label.match(/^Part ([\d.]+)/)![1];
  await page.getByTestId("part-details").nth(["1.1", "1.2", "2", "3"].indexOf(part)).click();
  await expect(page).not.toHaveURL(new RegExp(RESULT.split("?")[0].replaceAll("/", "\\/")), { timeout: 20_000 }); // the mock page has a report too
  const report = page.getByTestId("teacher-report");
  await expect(report).toBeVisible({ timeout: 20_000 });
  // "Nega X, Y emas?" repeated it in other words, sometimes with untrue advice (removed 26 Dec, Umid).
  await expect(page.getByTestId("explanation")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Asosiy tuzatish" })).toHaveCount(0);
  const below = page.getByRole("heading", { name: /^(Savollar|Fikrlaringiz|3 ta savolning hammasiga javob berdingiz)$/ }).first();
  expect((await report.boundingBox())!.y).toBeLessThan((await below.boundingBox())!.y);
  // At most 2 more problems, collapsed; the lesson button opens the part's course page at the lesson; point codes never show.
  expect(await page.locator("[data-report-item]").count()).toBeLessThanOrEqual(2);
  await expect(page.getByRole("link", { name: /^\d+-dars: / }).first()).toHaveAttribute("href", /dars=part-/);
  expect(await report.innerText()).not.toMatch(/\b[FA][1-3]\b/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
