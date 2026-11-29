import { expect, test, type Page } from "@playwright/test";

/*
 * Part 2 lessons 2–5 (lesson chat, mock mode). The browser has no speech-to-text here, so every speech check takes the
 * self-check path ("Aytdim", ticks); the speech-to-text path is covered by the unit tests of the matching helpers.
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

/** Rounds 1–3 of a chunk with `n` sentences, saying each one (self-check). */
async function rounds(page: Page, n: number) {
  await page.getByTestId("round-read").click();
  await page.getByTestId("round-read").click();
  for (const round of [2, 3]) {
    if (round === 3) await page.getByTestId("round-three").click();
    for (let i = 0; i < n; i += 1) {
      await page.getByTestId("round-say").click();
      await page.getByTestId("round-done").click();
    }
  }
}

test("lessons 2 → 5: details are saved, buttons wait for the work, the timer fills to 2:00", async ({ page }) => {
  // Lesson 2: the details gate the button; the START is built from them.
  await open(page, "part-2-lesson-2");
  for (let i = 0; i < 3; i += 1) await next(page);
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await page.getByTestId("chip-exam-IELTS").click();
  await page.getByLabel("Yil").fill("2022");
  await page.getByLabel("Yoshingiz").fill("17");
  await page.getByTestId("chip-where-school").click();
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await page.getByTestId("chip-who-my parents").click();
  await next(page);
  await expect(page.getByTestId("text-card").first()).toContainText("It was the day when I got my IELTS exam result.");
  await rounds(page, 4);
  await next(page);
  await expect(page.getByTestId("answer-timer")).toContainText("0:15 / 2:00");
  await expect(page.getByText("Daftaringizga BOSHI ni qo’lda yozib qo’ying", { exact: false })).toBeVisible();

  // Lesson 3a: warm-up first; grade and hours; then the rounds.
  await open(page, "part-2-lesson-3a");
  await expect(page.getByTestId("warmup")).toBeVisible();
  await next(page);
  await next(page);
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await page.getByTestId("chip-grade-9th").click();
  await page.getByTestId("chip-hours-2").click();
  await next(page);
  await expect(page.getByTestId("text-card").first()).toContainText("Back in 9th grade");
  await rounds(page, 4);
  await next(page);
  await expect(page.getByTestId("answer-timer")).toContainText("0:40 / 2:00");

  // Lesson 3b: rounds, then the join round.
  await open(page, "part-2-lesson-3b");
  await next(page);
  await rounds(page, 3);
  await next(page);
  await page.getByTestId("join-say").click();
  await page.getByTestId("join-done").click();
  await next(page);
  await expect(page.getByTestId("answer-timer")).toContainText("1:10 / 2:00");

  // Lesson 4: warm-up, university, the END, the flip drill, the full answer.
  await open(page, "part-2-lesson-4");
  await next(page);
  await next(page);
  await page.getByLabel("Universitet").fill("Westminster");
  await page.getByTestId("confirm-end-details").click();
  await rounds(page, 4);
  await next(page);
  await page.getByTestId("flip-say").click();
  await page.getByTestId("flip-done").click();
  await expect(page.getByTestId("flip-drill")).toContainText("much lower than I had expected");
  await next(page);
  await expect(page.getByTestId("answer-timer")).toContainText("1:30 / 2:00");
  await page.getByTestId("lesson-full-answer").click();
  const full = page.getByTestId("full-answer");
  await expect(full).toContainText("accepted to Westminster");
  await expect(full.getByText("Q1").first()).toBeVisible();
  await page.keyboard.press("Escape");

  // Lesson 5: warm-up, the speaking check with the self-check ticks, 2:00.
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
  // A short answer is told so, and never blocks.
  await expect(page.getByText("Biroz qisqa")).toBeVisible();
  await next(page);
  await expect(page.getByTestId("answer-timer")).toContainText("2:00 / 2:00");
});
