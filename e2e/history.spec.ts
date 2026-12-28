import { expect, test, type Page } from "@playwright/test";
import { shortPartIntros } from "./short-intro";

// The Part 2 / Part 3 spoken introductions are shortened (e2e/short-intro.ts).
test.beforeEach(async ({ context }) => {
  await shortPartIntros(context);
});

const TASK_URL = "/practice/speaking/b2-part2-advice-from-someone";
const BLACK = ".bg-primary.text-on-primary";
const resultHeading = (page: Page) => page.getByRole("heading", { name: /^Part 2 · Ball [0-5] · / });

/** Brief → preparation → recording → Baribir tugatish → the attempt's result page (mock providers). Returns its id. */
async function recordAnswer(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible(); // preparation has started
  await page.getByRole("button", { name: "Hozir gapirishni boshlash" }).click();
  await expect(page.getByRole("button", { name: "Tugatish", exact: true })).toBeVisible();
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "Tugatish", exact: true }).click();
  await page.getByRole("button", { name: "Baribir tugatish" }).click();
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });
  return page.url().split("/result/")[1];
}

const historyRows = (page: Page) => page.getByRole("region", { name: "Urinishlaringiz" }).getByRole("listitem");

test("History: empty state, then the student's attempts newest first, retries, the part filter, the chart from 3 scored attempts, and the dashboard's Oxirgi urinishlar", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));

  // Empty state, with the one black action.
  await page.goto("/history");
  await expect(page.getByRole("heading", { name: "Hali urinishlar yo’q" })).toBeVisible();
  await expect(page.getByRole("main").locator(BLACK)).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Birinchi mashqingizni boshlang" })).toHaveAttribute("href", TASK_URL);
  await expect(page.getByRole("link", { name: "Tarix" })).toHaveAttribute("aria-current", "page");
  await page.goto("/dashboard");
  await expect(page.getByTestId("lessons-card")).toBeVisible(); // nothing scored: the first visit

  // Two attempts: a first one and its retry. Not enough scored attempts for the chart.
  await page.goto(TASK_URL);
  const first = await recordAnswer(page);
  await page.getByRole("button", { name: /Shu maqsad bilan qayta urinish|Qayta topshirish|Qayta urinish/ }).click();
  // The retry brief is ready once its goal is shown (before that it offers no Tayyorlanishni boshlash).
  await expect(page.getByTestId("goal-say").getByTestId("phrase").first()).toBeVisible(); // the sentences to memorise are the goal (27 Dec)
  const retry = await recordAnswer(page);

  await page.goto("/history");
  await expect(historyRows(page)).toHaveCount(2);
  await expect(historyRows(page).nth(0).getByRole("link")).toHaveAttribute("href", `/result/${retry}`);
  await expect(historyRows(page).nth(1).getByRole("link")).toHaveAttribute("href", `/result/${first}`);
  await expect(historyRows(page).nth(0)).toContainText("Qayta urinish");
  await expect(historyRows(page).nth(0)).toContainText(/Maqsadga erishildi|Hali yo’q/);
  await expect(historyRows(page).nth(1)).not.toContainText("Qayta urinish");
  await expect(historyRows(page).nth(0)).toContainText(/Ball [0-5] · /);
  await expect(page.getByRole("heading", { name: "Ball o’zgarishi" })).toHaveCount(0);
  await expect(page.getByRole("main").locator(BLACK)).toHaveCount(0);

  // Only Part 2 tried, so there is nothing to filter: no chips at all (a lone "All | Part 2" pair reads as a label).
  await expect(page.getByRole("navigation", { name: "Qism bo’yicha saralash" })).toHaveCount(0);
  // The filtered view still has its own address.
  await page.goto("/history?part=2");

  // A row opens its result.
  await historyRows(page).nth(1).getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/result/${first}$`));
  await expect(resultHeading(page)).toBeVisible();

  // A third scored attempt: the chart appears, with the target band.
  await page.goto(TASK_URL);
  const third = await recordAnswer(page);
  await page.goto("/history?part=2");
  await expect(historyRows(page)).toHaveCount(3);
  await expect(historyRows(page).nth(0).getByRole("link")).toHaveAttribute("href", `/result/${third}`);
  const chart = page.getByRole("region", { name: "Ball o’zgarishi" });
  await expect(chart).toBeVisible();
  await expect(chart).toContainText("Maqsad · Ball 3");
  await expect(chart.locator("table tbody tr")).toHaveCount(3);

  // Dashboard: the same rows, newest first, and See all leads here.
  await page.goto("/dashboard");
  const recent = page.getByRole("region", { name: "Oxirgi urinishlar" });
  await expect(recent.getByRole("link", { name: /Advice from someone/ })).toHaveCount(3);
  await expect(recent.getByRole("link", { name: /Advice from someone/ }).first()).toHaveAttribute("href", `/result/${third}`);
  await recent.getByRole("link", { name: "Barcha urinishlarni ko’rish" }).click();
  await expect(page).toHaveURL(/\/history$/);
  await page.getByRole("navigation", { name: "Asosiy" }).getByRole("link", { name: "Bosh sahifa" }).click();
  await page.getByRole("navigation", { name: "Asosiy" }).getByRole("link", { name: "Tarix" }).click();
  await expect(page).toHaveURL(/\/history$/);

  // Another browser has none of these attempts.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto("/history");
  await expect(otherPage.getByRole("heading", { name: "Hali urinishlar yo’q" })).toBeVisible();
  expect(await otherPage.content()).not.toContain(first);
  await otherPage.goto("/dashboard");
  await expect(otherPage.getByTestId("lessons-card")).toHaveAttribute("data-lesson", "intro");
  await other.close();

  // Phone: no horizontal scroll.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/history");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  expect(errors).toEqual([]);
});
