import { devices, expect, test, type Page } from "@playwright/test";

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
  // Step 1: ‹ leads out of the lesson, so there is no "Orqaga" beside the black button yet.
  await expect(page.getByTestId("lesson-back")).toHaveAttribute("aria-label", "Orqaga");
  await expect(page.getByTestId("lesson-back-button")).toHaveCount(0);
  await next(page);
  // From step 2: the dark 24px ‹ in a 44×44 tap area, and "Orqaga" (1/3 width, outlined) left of the black button (2/3).
  const back = page.getByTestId("lesson-back");
  const arrow = await back.boundingBox();
  expect(arrow?.width).toBe(44);
  expect(arrow?.height).toBe(44);
  expect((await back.locator("svg").boundingBox())?.width).toBe(24);
  const orqaga = page.getByTestId("lesson-back-button");
  const primary = page.getByTestId("lesson-next");
  await expect(orqaga).toHaveText("Orqaga");
  const [o, p] = [await orqaga.boundingBox(), await primary.boundingBox()];
  expect(o!.x + o!.width).toBeLessThan(p!.x); // left of the black button
  expect(o!.width / (o!.width + p!.width)).toBeCloseTo(1 / 3, 1);
  expect(await orqaga.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)"); // outlined, not filled
  // Gaps show their labels, never ☐.
  await expect(page.getByTestId("start-card-empty")).toContainText("kim bilan");
  await expect(page.getByTestId("start-card-empty")).not.toContainText("▢");
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-2");

  // "Orqaga" goes back a screen; so do ‹ and the phone's back button; forward again keeps the place.
  await orqaga.click();
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-1");
  await next(page);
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
  // U-20 (approved): the age question, its hint, and the shortcut chip says 15 (not 18).
  await expect(page.getByTestId("details-form")).toContainText("Natijani olganingizda necha yoshda edingiz?");
  await expect(page.getByTestId("details-form")).toContainText("Hali natija olmagan bo’lsangiz, 15 ni bossangiz bo’ladi.");
  await expect(page.getByTestId("fallback-age")).toHaveText("15");
  for (const [id, value] of [["detail-year", "2023"], ["detail-age", "17"]]) await page.getByTestId(id).fill(value);
  await page.getByTestId("exam-CEFR").click();
  await page.getByTestId("place-home").click();
  await page.getByTestId("people-my-friends").click();
  await next(page);
  await expect(page.getByTestId("pinned-card")).toHaveAttribute("data-collapsed", "true");
  await expect(page.getByTestId("round-tap-list")).toBeVisible();
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) await page.getByTestId(`round-tick-${i}`).click(); // three reads (item 37)
  // Round 1 passed by ticks moves on by itself.
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-6");
});

/*
 * iPhone / Safari behaviour (plan item 35). Real WebKit is not installed in CI here, so this runs in Chromium with the
 * iPhone profile (touch, 390 px, its user agent) and reproduces the two Safari facts the lesson depends on: the swipe-back
 * gesture and the ← button are plain history steps (one entry per lesson step), and Safari throws a SecurityError from
 * history.pushState after ~100 calls in 30 s, after which ‹ and "Orqaga" must still step back.
 */
const { defaultBrowserType: _ignored, ...iPhone } = devices["iPhone 13"];
test.describe("iPhone", () => {
  test.use({ ...iPhone, reducedMotion: "reduce" });

  test("swipe-back and ← step back one lesson step at a time, forward again keeps the place", async ({ page }) => {
    await page.goto("/learn/part-2-lesson-2?mock=1");
    await next(page);
    await next(page);
    await expect(screen(page)).toHaveAttribute("data-screen", "l2-3");
    await page.goBack(); // the swipe from the left edge, and Safari's ←, are history.back()
    await expect(screen(page)).toHaveAttribute("data-screen", "l2-2");
    await page.goBack();
    await expect(screen(page)).toHaveAttribute("data-screen", "l2-1");
    await expect(page.getByTestId("lesson-back-button")).toHaveCount(0); // step 1
    await page.goForward();
    await expect(screen(page)).toHaveAttribute("data-screen", "l2-2");
    await page.goForward();
    await expect(screen(page)).toHaveAttribute("data-screen", "l2-3");
    // The in-lesson buttons use the same history steps: Orqaga, then ←, never leave the lesson.
    await page.getByTestId("lesson-back-button").click();
    await expect(screen(page)).toHaveAttribute("data-screen", "l2-2");
    await expect(page).toHaveURL(/part-2-lesson-2/);
  });

  test("after Safari refuses history.pushState (rate limit) ‹ and Orqaga still go back one step", async ({ page }) => {
    await page.addInitScript(() => {
      const original = history.pushState.bind(history);
      let calls = 0;
      history.pushState = (...args: Parameters<History["pushState"]>) => {
        // Safari: "SecurityError: Attempt to use history.pushState() more than 100 times per 30 seconds".
        if (++calls > 2) throw new DOMException("Attempt to use history.pushState() more than 100 times per 30 seconds", "SecurityError");
        original(...args);
      };
    });
    await page.goto("/learn/part-2-lesson-2?mock=1");
    for (let i = 0; i < 3; i++) await next(page); // the third step is the one whose history entry Safari refused
    await expect(screen(page)).toHaveAttribute("data-screen", "l2-4");
    await page.getByTestId("lesson-back-button").click();
    await expect(screen(page)).toHaveAttribute("data-screen", "l2-3");
    await page.getByTestId("lesson-back").click();
    await expect(screen(page)).toHaveAttribute("data-screen", "l2-2");
    await expect(page).toHaveURL(/part-2-lesson-2/);
  });
});
