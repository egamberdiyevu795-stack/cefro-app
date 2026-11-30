import { expect, test, type Page } from "@playwright/test";

/*
 * Lesson player navigation (UX audit, 30 Nov), demo mode: ‹ and the phone's back button step back without losing
 * anything, ✕ mid-lesson asks first and the lesson reopens where it was left, the Darslar map shows done / current /
 * next, gaps show their labels, and with no speech recognition the round goes straight to the tap-to-confirm list.
 */
test.use({ viewport: { width: 390, height: 780 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
  });
});

const next = (page: Page) => page.getByTestId("lesson-next").click();
const screen = (page: Page) => page.getByTestId("lesson-player");

test("back, phone back, exit confirmation and resume; gap labels; the map", async ({ page }) => {
  await page.goto("/learn/part-2-lesson-2?mock=1");
  await expect(page.getByTestId("lesson-step")).toHaveText("Qadam 1/8");
  await expect(page.getByTestId("demo-label")).toHaveText("Namuna rejimi. Hech narsa saqlanmaydi.");
  await next(page);
  // Gaps show their labels, never ☐.
  await expect(page.getByTestId("start-card-empty")).toContainText("kim bilan");
  await expect(page.getByTestId("start-card-empty")).not.toContainText("▢");
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-2");

  // ‹ goes back a screen, the phone's back button too; forward again keeps the place.
  await page.getByTestId("lesson-back").click();
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-1");
  await next(page);
  await next(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-3");
  await page.goBack();
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-2");

  // ✕ mid-lesson asks first; staying keeps the screen, leaving opens the map; reopening continues there.
  await page.getByTestId("lesson-exit").click();
  await expect(page.getByTestId("exit-dialog")).toContainText("Darsdan chiqasizmi?");
  await page.getByTestId("exit-stay").click();
  await expect(page.getByTestId("exit-dialog")).toHaveCount(0);
  await page.getByTestId("lesson-exit").click();
  await page.getByTestId("exit-leave").click();
  await expect(page.getByTestId("lessons-map")).toBeVisible();
  await expect(page.locator('[data-step="part-2-lesson-0"]')).toHaveAttribute("data-state", "current");
  await page.goto("/learn/part-2-lesson-2?mock=1");
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-2");
});

test("no speech recognition: the round is a tap-to-confirm list, never a dead end", async ({ page }) => {
  await page.goto("/learn/part-2-lesson-2?mock=1");
  for (let i = 0; i < 3; i++) await next(page);
  for (const [id, value] of [["detail-year", "2023"], ["detail-age", "17"]]) await page.getByTestId(id).fill(value);
  await page.getByTestId("exam-CEFR").click();
  await page.getByTestId("place-home").click();
  await page.getByTestId("people-my-friends").click();
  await next(page);
  await expect(page.getByTestId("pinned-card")).toHaveAttribute("data-collapsed", "true");
  await expect(page.getByTestId("round-tap-list")).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByTestId(`round-tick-${i}`).click();
  // Round 1 passed by ticks moves on by itself.
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-6");
});
