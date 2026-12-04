import { expect, test, type Page } from "@playwright/test";

/*
 * Part 1.2 lessons 0–3 in mock mode, on a phone-sized screen, with no speech recognition (the self-check fallback every
 * lesson keeps). Timers start only on a tap; the clock is driven by the test.
 */
test.use({ viewport: { width: 360, height: 800 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
    // The dev server's own badge (bottom left, not in production) would sit over the left answer button on a phone.
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = "nextjs-portal { display: none !important; }";
      document.head.append(style);
    });
  });
});

const next = (page: Page) => page.getByTestId("lesson-next").click();
const onScreen = (page: Page, id: string) => expect(page.getByTestId("lesson-player")).toHaveAttribute("data-screen", id);
const noHorizontalOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const roundTap = async (page: Page) => {
  await page.getByTestId("p12-round-tap").click();
};

test("Part 1.2 lessons 0–3: spotting, the skeleton, the three patterns, free self-checks and honest milestones", async ({ page }) => {
  test.setTimeout(240_000);
  await page.clock.install();

  // Lesson 0 · Part 1.2 haqida
  await page.goto("/learn/part-1-2-lesson-0?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-0");
  await expect(page.getByTestId("p12-misol")).toContainText("4-savol · Rasm savoli");
  await expect(page.getByTestId("p12-answer-map")).toHaveCount(0);
  await noHorizontalOverflow(page);
  await next(page);
  await expect(page.getByText("2 · Uchta javob qolipi — qo’shimcha savollar (5 va 6) uchun.", { exact: false })).toBeVisible();
  await next(page);
  await expect(page.getByText("Ikki sir", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Ketdik!" }).click();

  // Lesson 1 · Ikki sir
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-1");
  await expect(page.getByText("Part 1.2 bahosi (5 dan)")).toBeVisible();
  await next(page);
  await expect(page.getByTestId("p12-question")).toHaveText("“What can you see in these pictures?”");
  await page.getByTestId("option-p12-1-closer-a").click();
  await onScreen(page, "p12-1-3");
  await expect(page.locator('[data-tone="mistake"]')).toContainText("Afsuski, yo’q. A javob ham yaxshi");
  await expect(page.getByTestId("p12-phrases").getByTestId("p12-say")).toHaveCount(5);
  await next(page);
  await expect(page.getByText("Dilnoza", { exact: false }).first()).toBeVisible();
  await page.getByTestId("option-p12-1-answered-sherbek").click();
  await onScreen(page, "p12-1-5");
  await expect(page.locator('[data-tone="good"]')).toContainText("To’g’ri! Sherbek birinchi gapdayoq javob berdi");
  await next(page);
  // 1.6 must be answered correctly: a wrong pick fades and asks again.
  await page.getByTestId("option-p12-1-fix-c").click();
  await expect(page.getByText("Qayta urinib ko’ring")).toBeVisible();
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await expect(page.getByTestId("option-p12-1-fix-c")).toBeDisabled();
  await page.getByTestId("option-p12-1-fix-b").click();
  await expect(page.getByText("To’g’ri! Birinchi gapda javob + B1 dan yuqori tuzilma (“which means that”).")).toBeVisible();
  await next(page);
  await expect(page.getByText("✓ Tabriklayman! 1-dars tugadi.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Keyinroq davom etaman" })).toBeVisible();
  await page.getByRole("link", { name: "2-darsga o’tish" }).click();

  // Lesson 2 · Rasm skeleti
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-2");
  await page.getByTestId("p12-word-crowded").click();
  await expect(page.getByText("The park is quite crowded at the weekend.")).toBeVisible();
  await noHorizontalOverflow(page);
  await next(page);
  await expect(page.getByTestId("p12-answer-map").locator("li").first()).toHaveAttribute("data-state", "progress");
  await expect(page.getByTestId("p12-gaps")).toContainText("kim + nima + qayerda");
  await next(page);
  await expect(page.getByTestId("p12-model-text")).toContainText("a group of young people working out in a spacious gym");
  await next(page);

  // Rounds: full → first letters → hidden (picture details stay visible).
  await onScreen(page, "p12-2-4-r1");
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await roundTap(page);
  await next(page);
  await onScreen(page, "p12-2-4-r2");
  await expect(page.getByTestId("p12-round-text")).toContainText("spacious gym");
  await page.getByTestId("p12-round-peek").click();
  await roundTap(page);
  await expect(page.getByTestId("p12-round-repeat")).toContainText("Endi ko’rmasdan yana bir marta ayting.");
  await page.getByTestId("p12-round-again").click();
  await roundTap(page);
  await next(page);
  await onScreen(page, "p12-2-4-r3");
  await roundTap(page);
  await expect(page.getByTestId("p12-stop")).toBeVisible();
  await next(page);

  // 2.5 · Vaqt belgilari: the timer starts only on the tap; banners at 0:15 and 0:30.
  await onScreen(page, "p12-2-5");
  await expect(page.getByTestId("p12-time-marks")).toContainText("0:30 → farq");
  await expect(page.getByTestId("p12-banner")).toHaveCount(0);
  await page.clock.runFor(20_000);
  await expect(page.getByTestId("p12-clock").first()).toHaveText("0:00 / 0:45");
  await page.getByTestId("p12-timer-start").click();
  await page.clock.runFor(16_000);
  await expect(page.getByTestId("p12-banner")).toHaveText("0:15 → Ikkinchi rasm");
  await page.clock.runFor(15_000);
  await expect(page.getByTestId("p12-banner")).toHaveText("0:30 → Farq");
  await page.clock.runFor(15_000);
  await page.getByTestId("p12-tick-contrast").check();
  await page.getByTestId("p12-selfcheck-confirm").click();
  await expect(page.getByTestId("p12-result")).toContainText("“In contrast” — 0:20 gacha");
  await expect(page.getByTestId("p12-result")).toContainText("“difference” — 0:35 gacha");
  await next(page);

  // 2.6 · a new pair: 10 s preparation, then 45 s speaking; the skeleton is one tap away for 5 s.
  await onScreen(page, "p12-2-6");
  await expect(page.locator('[data-testid="p12-pictures"][data-pair="B"]')).toBeVisible();
  await page.getByTestId("p12-skeleton-peek").click();
  await expect(page.getByTestId("p12-picture-task").getByTestId("p12-gaps")).toBeVisible();
  await page.clock.runFor(5_500);
  await expect(page.getByTestId("p12-picture-task").getByTestId("p12-gaps")).toHaveCount(0);
  await page.getByTestId("p12-prep-start").click();
  await expect(page.getByTestId("p12-picture-task")).toHaveAttribute("data-phase", "prep");
  await page.clock.runFor(10_500);
  await expect(page.getByTestId("p12-picture-task")).toHaveAttribute("data-phase", "speak");
  await page.clock.runFor(20_000);
  await page.getByTestId("p12-take-stop").click();
  await page.getByTestId("p12-tick-both").check();
  await page.getByTestId("p12-tick-word-crowded").click();
  await page.getByTestId("p12-selfcheck-confirm").click();
  await expect(page.getByTestId("p12-row-skeleton")).toHaveAttribute("data-ok", "false");
  await expect(page.getByTestId("p12-row-words")).toContainText("Yaxshiroq so’zlar: 1 ta");
  await expect(page.getByTestId("p12-hint").first()).toContainText("Javob biroz qisqa");
  await next(page);

  // Not passed: the honest message and a retry back to 2.6.
  await onScreen(page, "p12-2-done");
  await expect(page.getByText("Skeletning asosini o’rgandingiz. Hali to’liq chiqmadi", { exact: false })).toBeVisible();
  await expect(page.getByText("✓ Tabriklayman! Endi ikki rasmni", { exact: false })).toHaveCount(0);
  await page.getByTestId("lesson-retry").click();
  await onScreen(page, "p12-2-6");
  await page.getByTestId("p12-prep-start").click();
  await page.clock.runFor(10_500);
  await page.clock.runFor(46_000);
  await page.getByTestId("p12-tick-both").check();
  await page.getByTestId("p12-tick-skeleton").check();
  await page.getByTestId("p12-tick-word-spacious").click();
  await page.getByTestId("p12-tick-word-cheerful").click();
  await page.getByTestId("p12-selfcheck-confirm").click();
  await expect(page.getByTestId("p12-hint").first()).toContainText("Vaqt tugadi");
  await next(page);
  await expect(page.getByText("✓ Tabriklayman! Endi ikki rasmni 45 soniyada tasvirlay olasiz.", { exact: false })).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveCount(0);
  await page.getByTestId("p12-peek").click();
  await expect(page.getByTestId("p12-gaps")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("cefro-lessons:demo") ?? "{}").finishedResults?.["part-1-2-lesson-2"]?.answers?.["p12-2-say"]))
    .toMatch(/^b1-k1-w2-t45-p0-cx$/);
  await page.getByRole("link", { name: "3-darsga o’tish" }).click();

  // Lesson 3 · Uchta savol turi
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-3");
  await expect(page.getByTestId("p12-answer-map").locator("li").first()).toHaveAttribute("data-state", "done");
  await next(page);

  // 3.2: 3 or fewer right → the rule card and a second set; never a third.
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  for (let i = 0; i < 6; i++) {
    await expect(page.getByTestId("p12-quiz-step")).toHaveText(`Savol ${i + 1}/6`);
    await page.getByTestId("p12-type-tanlash").click();
    if (i === 0) await expect(page.getByTestId("p12-quiz-wrong")).toHaveText("Bu sabab haqidagi savol.");
    if (i === 2) await expect(page.getByTestId("p12-quiz-wrong")).toHaveText("Bu o’zingiz haqingizdagi savol.");
    await page.getByTestId("p12-quiz-next").click();
  }
  await expect(page.getByTestId("p12-rule-card")).toContainText("Qanday taniymiz?");
  for (const type of ["sabab", "tanlash", "ozim", "sabab", "tanlash", "ozim"]) {
    await page.getByTestId(`p12-type-${type}`).click();
    await expect(page.getByTestId("p12-quiz-right")).toBeVisible();
    await page.getByTestId("p12-quiz-next").click();
  }
  await expect(page.getByTestId("p12-quiz-score")).toHaveText("6 / 6 to’g’ri");
  await next(page);

  // 3.3: each pattern under its question.
  for (const q of ["Why do some people prefer doing sport indoors?", "Do you prefer doing sport indoors or outdoors?", "When did you last do sport outdoors?"]) {
    await expect(page.getByTestId("p12-pictures").getByTestId("p12-question")).toHaveText(`“${q}”`);
    await next(page);
  }

  // 3.4: rounds 1–3 for each pattern, “Qolip 1/3”.
  for (let i = 1; i <= 3; i++) {
    await expect(page.getByRole("heading", { name: `Qolip ${i}/3` })).toBeVisible();
    for (const round of ["1", "2", "3"]) {
      await expect(page.getByTestId("p12-rounds")).toHaveAttribute("data-round", round);
      await roundTap(page);
    }
    await expect(page.getByTestId("p12-stop")).toBeVisible();
    await next(page);
  }

  // 3.5: tap the type (the timer starts on the tap), 5 s + 30 s, the 0:20 mark, then a self-check.
  const answer = async (pattern: boolean, first: boolean, type: string) => {
    await page.getByTestId(`p12-type-${type}`).click();
    await expect(page.getByTestId("p12-follow-up")).toHaveAttribute("data-phase", "prep");
    await page.clock.runFor(5_500);
    await page.clock.runFor(21_000);
    await expect(page.getByTestId("p12-banner")).toHaveText("0:20 → Tugating");
    await page.clock.runFor(10_000);
    if (pattern) await page.getByTestId("p12-tick-pattern").check();
    if (first) await page.getByTestId("p12-tick-first").check();
    await page.getByTestId("p12-selfcheck-confirm").click();
    await expect(page.getByTestId("p12-row-time")).toContainText("0:30 / 0:30");
    await next(page);
  };
  await answer(true, true, "sabab");
  await answer(false, true, "tanlash");
  await answer(true, false, "ozim");
  await expect(page.getByText("Uchta qolipni o’rgandingiz, lekin hali to’liq chiqmadi", { exact: false })).toBeVisible();
  await page.getByTestId("lesson-retry").click();
  await onScreen(page, "p12-3-5-1");
  await answer(true, true, "sabab");
  await answer(true, true, "tanlash");
  await answer(true, true, "ozim");
  await expect(page.getByText("✓ Tabriklayman! Endi qo’shimcha savollarga 30 soniyada javob berishni bilasiz.")).toBeVisible();
  await noHorizontalOverflow(page);
  await expect(page.getByRole("link", { name: "4-darsga o’tish" })).toHaveAttribute("href", "/learn/part-1-2-lesson-4?mock=1");
  await expect
    .poll(() => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("cefro-lessons:demo") ?? "{}").done ?? {})))
    .toEqual(expect.arrayContaining(["part-1-2-lesson-0", "part-1-2-lesson-1", "part-1-2-lesson-2", "part-1-2-lesson-3"]));
});
