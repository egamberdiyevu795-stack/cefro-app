import { expect, test } from "@playwright/test";

/*
 * The daily plan (Umid, 27 Dec) in mock mode, turned on with `reja=1` (the other suites run with DAY_PLAN=off): the
 * Darslar tab's part cards snap and change the day list, "Tartib" moves the chosen part first, and Home shows "Bugun".
 */

const DAY = 86_400_000;

test.beforeEach(async ({ page }) => {
  const now = Date.now();
  const store = {
    done: { "speaking-intro": now - 2 * DAY, "part-1-2-lesson-0": now - DAY, "part-1-2-lesson-1": now - DAY, "part-1-2-lesson-2": now - DAY },
    resume: {},
    start: { part: "1.2", at: now - 2 * DAY },
    plan: { points: "5-4-3-3", at: now - 2 * DAY },
  };
  await page.addInitScript((s) => {
    localStorage.setItem("cefro-lessons:demo", s);
    localStorage.setItem("cefro.dayPlan.nudged.v1", "1");
  }, JSON.stringify(store));
});

test("Darslar: the chosen part first, today's day with Boshlash, cards change the days", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/lessons?mock=1&reja=1");
  await expect(page.getByTestId("day-plan")).toBeVisible();
  await expect(page.getByTestId("day-plan-total")).toHaveText("Jami 1 / 13 kun");
  const days = page.getByTestId("day-plan-days").getByTestId("day-plan-day");
  await expect(days).toHaveCount(3);
  await expect(days.nth(0)).toHaveAttribute("data-state", "done");
  await expect(days.nth(1)).toHaveAttribute("data-state", "today");
  await expect(days.nth(1).getByRole("link", { name: "Boshlash" })).toHaveAttribute("href", "/learn/part-1-2-lesson-3?mock=1");

  // Part 1.1 is the second card: tapping it brings it to the front and lists its 4 days.
  await page.getByTestId("day-plan-card-1-1").click();
  await expect(page.getByTestId("day-plan-card-1-1")).toHaveAttribute("aria-pressed", "true");
  await expect(days).toHaveCount(4);
  await expect(days.nth(0)).toHaveAttribute("data-state", "today");
});

test("Tartib: another part saved comes first", async ({ page }) => {
  await page.goto("/lessons?mock=1&reja=1");
  await page.getByTestId("day-plan-order").click();
  await expect(page.getByTestId("day-plan-picker")).toBeVisible();
  await page.getByTestId("day-plan-pick-2").click();
  await page.getByTestId("day-plan-save").click();
  await expect(page.getByTestId("day-plan-picker")).toBeHidden();
  await expect(page.getByTestId("day-plan-cards").locator("button").first()).toHaveAttribute("data-testid", "day-plan-card-2");
});

test("Home: the Bugun card shows today's day and opens its lesson", async ({ page }) => {
  await page.goto("/dashboard?mock=1&reja=1");
  const card = page.getByTestId("today-card");
  await expect(card).toBeVisible();
  await expect(page.getByTestId("today-card-title")).toHaveText("Part 1.2");
  await expect(page.getByTestId("today-card-topic")).toHaveText("3 ta savolga javob va bepul AI sinov");
  await expect(card.getByRole("link", { name: "Boshlash" })).toHaveAttribute("href", "/learn/part-1-2-lesson-3?mock=1");
  await expect(page.getByTestId("today-card-all")).toHaveAttribute("href", "/lessons?mock=1");
});

test("off: reja=0 shows the old course", async ({ page }) => {
  await page.goto("/lessons?mock=1&reja=0");
  await expect(page.getByTestId("lesson-list")).toBeVisible();
  await expect(page.getByTestId("day-plan")).toHaveCount(0);
});
