import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 360, height: 780 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
  });
});

const next = (page: Page) => page.getByTestId("lesson-next").click();
const screen = (page: Page) => page.getByTestId("lesson-player");
/** Round 2 or 3: three tries, each ticked through, "Keyingi urinish" between them. */
const finishTries = async (page: Page) => {
  for (let i = 0; i < 3; i++) {
    await finishRound(page);
    if (i < 2) await page.getByTestId("round-next-try").click();
  }
};
const finishRound = async (page: Page) => {
  await expect(page.getByTestId("round-tap-list")).toBeVisible();
  const ticks = page.locator('[data-testid^="round-tick-"]');
  for (let i = 0; i < await ticks.count(); i++) await ticks.nth(i).click();
};

test("lesson 2 shows the honest milestone after a peek, retry clears round 3, and the result survives reopening", async ({ page }) => {
  await page.goto("/learn/part-2-lesson-2?mock=1");
  await expect(screen(page)).toBeVisible();
  for (let i = 0; i < 3; i++) await next(page);
  await page.getByTestId("detail-year").fill("2023");
  await page.getByTestId("detail-age").fill("17");
  await page.getByTestId("exam-CEFR").click();
  await page.getByTestId("place-home").click();
  await page.getByTestId("people-my-friends").click();
  await next(page);

  for (let i = 0; i < 3; i++) await finishRound(page); // round 1: three reads (item 37)
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-6");
  await finishTries(page);
  await next(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-7");
  await page.getByTestId("round-peek").click();
  await finishTries(page);
  await next(page);

  const honest = "Asosini o’rgandingiz. Hali to’liq chiqmadi, bu normal holat: yana bir marta urinib ko’ring yoki keyingi darslarda mashq qilamiz.";
  const claim = "Endi istalgan Part 2 mavzusini ishonch bilan boshlay olasiz, va 2 daqiqangizning 15 soniyasi allaqachon tayyor!";
  await expect(page.getByText(honest, { exact: true })).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveText("Yana urinish");
  await page.getByTestId("lesson-retry").click();
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-7");
  await finishTries(page);
  await next(page);
  await expect(page.getByText(claim, { exact: true })).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveCount(0);

  await page.goto("/learn/part-2-lesson-2?mock=1&at=end");
  await expect(screen(page)).toHaveAttribute("data-screen", "l2-done");
  await expect(page.getByText(claim, { exact: true })).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveCount(0);
});
