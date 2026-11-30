import { expect, test, type Page } from "@playwright/test";

/*
 * Part 2 lessons 3a, 3b, 4 and 5 in the lesson chat (demo mode). The browser has no speech-to-text here, so every speech
 * check takes the tap-to-confirm path ("Aytdim", ticks); the matching itself is covered by the unit tests.
 */
test.use({ viewport: { width: 390, height: 780 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
  });
});

const open = async (page: Page, step: string) => {
  await page.goto(`/learn/${step}?mock=1`);
  await expect(page.getByTestId("lesson-player")).toBeVisible();
};
const next = (page: Page) => page.getByTestId("lesson-next").click();
const say = (page: Page) => page.getByTestId("round-tap").first().click();
const timer = (page: Page) => page.getByTestId("timer-bar");

test("lessons 3a → 3b → 4 → 5: warm-ups, details, rounds, join, flip drill, Q3 check, tracker and timer", async ({ page }) => {
  // 3a: warm-up, grade and hours (the button waits), the rounds.
  await open(page, "part-2-lesson-3a");
  await expect(page.getByTestId("warmup")).toBeVisible();
  await expect(timer(page)).toContainText("0:15 / 2:00");
  await next(page);
  await next(page);
  await expect(page.getByTestId("lesson-next")).toBeDisabled();
  await page.getByTestId("grade-9th").click();
  await expect(page.getByTestId("lesson-next")).toBeDisabled();
  await page.getByTestId("hours-2").click();
  await next(page);
  await expect(page.getByTestId("chunk-card-middle1")).toContainText("Back in 9th grade, my teacher advised me to learn a foreign language.");
  await page.getByTestId("score-line").first().click();
  await expect(page.getByTestId("score-reason")).toBeVisible();
  // Round 1 of the MIDDLE is read three times (1/3 · 2/3 · 3/3).
  await expect(page.getByTestId("round-reads")).toContainText("O’qish 1/3");
  await say(page);
  await expect(page.getByTestId("round-reads")).toContainText("O’qish 2/3");
  await say(page);
  await say(page); // round 1 done: round 2 opens
  await page.getByTestId("round-peek").click();
  await say(page); // round 2 with a peek: "Ko’rishsiz yana bir marta"
  await expect(page.getByTestId("round-repeat")).toBeVisible();
  await expect(page.getByTestId("round-repeat-continue")).toHaveCount(0); // only after 3 tries
  await page.getByTestId("round-repeat-again").click();
  await say(page); // round 2 again, no peek: passed
  await next(page);
  await say(page); // round 3
  await next(page);
  await expect(timer(page)).toContainText("0:40 / 2:00");
  await expect(page.getByTestId("notebook-middle1")).toContainText("studied for 2 hours every day");

  // 3b: its own text, three rounds, then the join round.
  await open(page, "part-2-lesson-3b");
  await next(page);
  for (let i = 0; i < 3; i++) await say(page); // round 1, three reads
  await say(page);
  await next(page);
  await say(page);
  await next(page);
  await expect(page.getByText("Endi ikkala qismni birga, bir nafasda ayting.")).toBeVisible();
  await say(page); // join round
  await next(page);
  await expect(timer(page)).toContainText("1:10 / 2:00");
  await expect(page.getByTestId("notebook-middle")).toContainText("Back in 9th grade");

  // 4: warm-up, university, END rounds, the flip drill on the failure card, the full answer.
  await open(page, "part-2-lesson-4");
  await expect(page.getByTestId("warmup")).toContainText("O’RTASI");
  await next(page);
  await next(page);
  await expect(page.getByTestId("lesson-next")).toBeDisabled();
  await page.getByTestId("detail-university").fill("Westminster");
  await next(page);
  await expect(page.getByTestId("chunk-card-end")).toContainText("accepted to Westminster");
  await say(page);
  await say(page);
  await next(page);
  await say(page);
  await next(page);
  await expect(page.getByTestId("pinned-card")).toContainText("Trying and failing");
  await expect(page.getByTestId("flip-help")).toContainText("happiest day → worst day");
  // Each changing slot carries the same number as its row in "Yordam".
  await expect(page.getByTestId("round-text").getByTestId("slot-badge")).toHaveText(["1", "2", "3", "4", "5"]);
  await expect(page.getByTestId("flip-help").getByTestId("slot-badge")).toHaveCount(5);
  await say(page); // the flip drill moves on by itself
  await next(page);
  await expect(timer(page)).toContainText("1:30 / 2:00");
  await page.getByTestId("lesson-full-answer").click();
  const full = page.getByTestId("full-answer");
  await expect(full).toContainText("accepted to Westminster");
  await expect(full).toContainText("studied for 2 hours every day"); // lesson 3a's details came along
  await expect(full.getByText("Q1").first()).toBeVisible();
  await page.keyboard.press("Escape");

  // 5: warm-up, the formula, the speaking check with ticks and a short time.
  await open(page, "part-2-lesson-5");
  await next(page);
  await next(page);
  await next(page);
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await page.getByTestId("speak-start").click();
  await page.waitForTimeout(1200);
  await page.getByTestId("speak-stop").click();
  for (const id of ["people", "because", "example"]) await page.getByTestId(`tick-${id}`).check();
  await page.getByTestId("speak-confirm").click();
  await expect(page.getByTestId("speak-result")).toBeVisible();
  await expect(page.getByTestId("speak-short")).toBeVisible(); // under 20 seconds: told so, never blocked
  await next(page);
  await expect(timer(page)).toContainText("2:00 / 2:00");
  await expect(page.getByTestId("lesson-full-answer")).toBeVisible();
});

test("the lesson screens keep the app's design: grey page, no blob or tinted background", async ({ page }) => {
  await open(page, "part-2-lesson-3a");
  await expect(page.getByTestId("lesson-player")).toHaveClass(/bg-page/);
  await expect(page.locator(".lesson-breathe, .lesson-drift-a, .lesson-drift-b")).toHaveCount(0);
});
