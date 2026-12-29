import { expect, test } from "@playwright/test";
import { audit } from "./audit";

/*
 * The student's own score plan on the mock result, and the teacher report on a part's own result page, at 360 px (Umid, 6 Dec).
 * Demo mode: nothing is sent to the server. Screenshots go to test-results/mock-plan/.
 */
const RESULT = "/practice/mock/demo-mock?mock=1";
test.use({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });

test.beforeEach(async ({ page }) => {
  page.on("request", (r) => expect(new URL(r.url()).pathname.startsWith("/api/"), `no API call: ${r.url()}`).toBe(false));
});

test("the mock result follows the student's own plan: score and goal, the one part to raise, then the parts", async ({ page }) => {
  await page.goto(`${RESULT}&reja=5-4-3-3`);
  const [level, advice, rows] = [page.getByTestId("mock-level"), page.getByTestId("mock-advice"), page.getByTestId("mock-parts")];
  await expect(level).toContainText("maqsad 54");
  await expect(page.getByTestId("plan-next")).toHaveText("B2 gacha 1 ball");
  await expect(advice.getByRole("heading")).toHaveText("Part 1.1 dan yana 1 ball oling");
  await expect(advice).toContainText("Shunda speaking balingiz 51 bo’ladi, ya’ni B2.");
  await expect(page.getByTestId("part-to-goal")).toHaveText(["Maqsadgacha 2 ball", "Maqsadgacha 1 ball"]);
  expect((await level.boundingBox())!.y).toBeLessThan((await advice.boundingBox())!.y);
  expect((await advice.boundingBox())!.y).toBeLessThan((await rows.boundingBox())!.y);
  await expect(page.getByTestId("mock-fix")).toHaveCount(0);
  await expect(page.getByTestId("reason-flag")).toHaveCount(0); // "Bu noto’g’ri" stays on each part page
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await audit(page, 1);
  await page.screenshot({ path: "test-results/mock-plan/plan-360.png", fullPage: true });

  // The label says why this part: the easiest points at the student's own level (Umid, 29 Dec), whatever the plan is.
  await expect(page.getByTestId("advice-label")).toHaveText("Eng oson ball");
  await expect(advice).toContainText("Darajangiz bu partdan 5 ball olishga yetadi.");
  // The demo student gave a reason ("because") and skipped question 3: the advice is the question, not "add a reason".
  await expect(page.getByTestId("advice-why")).toHaveText("Siz 3-savolni tashlab ketdingiz.");
  await expect(advice).toContainText("3-savolga javob bering: \"Who do you spend the most time with in your family?\"");
  await expect(advice.getByTestId("phrase")).toHaveCount(0);
  // The lesson for this mistake is named on the card and opens its course with that lesson marked.
  const lesson = advice.getByTestId("advice-lesson");
  await expect(lesson).toHaveText("Sizga shu dars kerak2-dars: Javob formulasi");
  await expect(lesson).toHaveAttribute("href", /^\/learn\?part=1\.1&dars=part-1-1-lesson-2.*mock=1/);
  await page.goto(`${RESULT}&reja=3-3-4-4`);
  await expect(advice).toHaveAttribute("data-part", "1.1");
  await expect(advice.getByRole("link").first()).toHaveAttribute("href", /mock=1/);
});

test("a weak part's own page: the teacher report alone says why and what to do, above the questions", async ({ page }) => {
  await page.goto(RESULT);
  const label = (await page.getByTestId("mock-advice").getByRole("heading").innerText())!;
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
