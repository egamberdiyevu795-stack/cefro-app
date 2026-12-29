import { expect, test, type Page } from "@playwright/test";

/*
 * Part 1.1 lessons 0–3 in mock mode, on a phone-sized screen, with no speech recognition (the self-check fallback every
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

/** 5 s of preparation, a few seconds of speaking, then stop. */
async function takeAnswer(page: Page) {
  await page.getByTestId("p11-start").click();
  await expect(page.getByText("Tayyorlanish", { exact: true })).toBeVisible();
  await page.clock.runFor(5_500);
  await expect(page.getByTestId("p11-take-stop")).toBeVisible();
  await page.clock.runFor(3_000);
  await page.getByTestId("p11-take-stop").click();
}

test("Part 1.1 lessons 0–2: what it is, the two secrets, the formula with a cold answer, free self-checks and honest milestones", async ({ page }) => {
  test.setTimeout(240_000);
  await page.clock.install();

  // Lesson 0 · Part 1.1 haqida
  await page.goto("/learn/part-1-1-lesson-0?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-1-lesson-0");
  await expect(page.getByText("Part 1.1 — imtihonning eng oson qismi", { exact: false })).toBeVisible();
  await expect(page.getByText("2-savol — “What do you do in your free time?”")).toBeVisible();
  await expect(page.getByTestId("p12-answer-map")).toHaveCount(0);
  await noHorizontalOverflow(page);
  // v2 (28 Dec): no roadmap screen; the first button finishes lesson 0.
  await page.getByRole("link", { name: "Usul qanday?" }).click();

  // Lesson 1 · Ikki sir
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-1-lesson-1");
  await expect(page.getByText("Part 1.1 bahosi (5 dan)")).toBeVisible();
  await next(page);
  await expect(page.getByText("“What do you usually do at the weekends?”")).toBeVisible();
  await expect(page.getByTestId("lesson-next")).toHaveCount(0); // a pick comes first
  await page.getByTestId("option-p11-1-answered-dilnoza").click();
  // P1.1-U3: the question and the chosen answer stay; the feedback is under them; the button moves on.
  await onScreen(page, "p11-1-2");
  await expect(page.getByText("“What do you usually do at the weekends?”")).toBeVisible();
  await expect(page.getByTestId("option-p11-1-answered-dilnoza")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-tone="mistake"]')).toContainText("Afsuski, yo’q. Dilnoza ravon gapirdi");
  await next(page);
  await expect(page.getByText("“Tell me about your hometown.”")).toBeVisible();
  await page.getByTestId("option-p11-1-closer-b").click();
  await onScreen(page, "p11-1-4");
  await expect(page.locator('[data-tone="good"]')).toContainText("To’g’ri! B da ikkita kuchli tuzilma bor");
  await next(page);
  await onScreen(page, "p11-1-5");
  await expect(page.getByTestId("p12-phrases").getByTestId("p12-say")).toHaveCount(3);
  await next(page);
  // 1.4 must be answered correctly: a wrong pick fades and asks again.
  await page.getByTestId("option-p11-1-fix-c").click();
  await expect(page.getByText("Qayta urinib ko’ring")).toBeVisible();
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await expect(page.getByTestId("option-p11-1-fix-c")).toBeDisabled();
  await page.getByTestId("option-p11-1-fix-b").click();
  await expect(page.getByText("To’g’ri! Darhol javob, ustiga “who” bilan kuchli tuzilma.")).toBeVisible();
  await next(page);
  await expect(page.getByText("✓ 1-dars tugadi.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Keyinroq davom etaman" })).toBeVisible();
  await page.getByRole("link", { name: "2-darsga o’tish" }).click();

  // Lesson 2 · Javob formulasi v3 (29 Dec): who it is for, then Javob → Sabab → Misol and "what's missing"; no speaking here.
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-1-lesson-2");
  await expect(page.getByTestId("p11-baseline")).toHaveCount(0);
  await expect(page.getByText("Bu dars javob uchun g‘oya topishga qiynaladiganlar uchun", { exact: false })).toBeVisible();
  await page.getByTestId("option-p11-2-fork-learn").click();

  // 2.2 the formula on the model answer, each sentence with its part's name
  await expect(page.getByText("Javob formulasi", { exact: true })).toBeVisible();
  for (const [i, part] of ["Javob", "Sabab", "Misol"].entries()) await expect(page.getByTestId(`p11-tagged-${i + 1}`)).toContainText(part);
  await expect(page.getByTestId("p11-tagged")).toContainText("For example, last week I finished a short novel");
  await next(page);

  // 2.3 what's missing: 0 of 3 right → how to find, then a second set
  await expect(page.getByTestId("p11-quiz-header")).toHaveText("1-misol / 3");
  await expect(page.getByTestId("p11-quiz-task")).toContainText("Bu javobda qaysi qism yo’q?");
  await expect(page.getByTestId("p11-quiz-gap")).toHaveText("[ ? ]");
  await expect(page.getByTestId("p11-quiz-answer").locator("li").first()).toHaveAttribute("data-testid", "p11-quiz-gap");
  await page.getByTestId("p11-quiz-sabab").click();
  await expect(page.getByTestId("p11-quiz-gap")).toHaveAttribute("data-state", "wrong");
  await expect(page.getByTestId("p11-quiz-line")).toContainText("Javob yo’q: qaysi fasl ekani aytilmadi.");
  await page.getByTestId("p11-quiz-next").click();
  await page.getByTestId("p11-quiz-javob").click();
  await expect(page.getByTestId("p11-quiz-line")).toContainText("Sabab yo’q");
  await page.getByTestId("p11-quiz-next").click();
  await page.getByTestId("p11-quiz-javob").click();
  await page.getByTestId("p11-quiz-next").click();
  await expect(page.getByTestId("p11-quiz-score")).toHaveText("0 / 3 to’g’ri");
  await expect(page.getByTestId("p11-how-to")).toContainText("Qanday topaman?");
  await page.getByTestId("p11-quiz-second").click();
  await expect(page.getByText("“Do you have any pets?”")).toBeVisible();
  await page.getByTestId("p11-quiz-javob").click();
  await page.getByTestId("p11-quiz-next").click();
  await page.getByTestId("p11-quiz-sabab").click();
  await page.getByTestId("p11-quiz-next").click();
  await page.getByTestId("p11-quiz-misol").click();
  await page.getByTestId("p11-quiz-next").click();
  await expect(page.getByTestId("p11-quiz-score")).toHaveText("3 / 3 to’g’ri");
  await noHorizontalOverflow(page);
  await next(page);

  await expect(page.getByText("Formulani daftaringizga yozing: Javob → Sabab → Misol.")).toBeVisible();
  // v2 (28 Dec): the free AI test (part-1-1-lesson-7) comes next.
  await expect(page.getByRole("link", { name: "3-darsga o’tish" })).toHaveAttribute("href", /^\/learn\/part-1-1-lesson-7(\?|$)/);
});

test("Part 1.1 lesson 2: 'G‘oya topaman' skips straight to the free test", async ({ page }) => {
  await page.clock.install();
  await page.goto("/learn/part-1-1-lesson-2?mock=1");
  await page.getByTestId("option-p11-2-fork-skip").click();
  await page.clock.runFor(10_000);
  await expect(page.getByText("Unda darhol bepul AI sinov", { exact: false })).toBeVisible();
  await expect(page.getByTestId("p11-quiz-header")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "3-darsga o’tish" })).toHaveAttribute("href", /^\/learn\/part-1-1-lesson-7(\?|$)/);
});

/** Says the own sentence of structure n with the self-check tap. */
async function ownSentence(page: Page) {
  // P1.1-U7: "Misolni ishlatish" is a real secondary button: outlined, 44 px high, not a white pill on a white card.
  const useExample = page.getByTestId("p11-use-example");
  expect(await useExample.evaluate((el) => getComputedStyle(el).borderTopWidth)).not.toBe("0px");
  expect((await useExample.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await useExample.click();
  await page.getByTestId("p11-own-tap").click();
  await expect(page.getByTestId("p11-own-ok")).toBeVisible();
}

test("Part 1.1 lesson 3: five structures (learn, spot, own sentence), the adaptive second set, the recall rounds and an honest end", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/learn/part-1-1-lesson-3?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-1-lesson-3");
  await expect(page.getByText("5 · much more… than… / the best… I have ever…")).toBeVisible();
  await next(page);

  // Structure 1: the spot task must be got right; 1 wrong pick here
  await expect(page.getByTestId("lesson-step")).toHaveText("Tuzilma 1/5");
  await expect(page.getByTestId("p11-structure").getByTestId("p11-say")).toHaveCount(1);
  await expect(page.getByText("for + muddat (for ten years) · since + boshlangan vaqt (since 2015).")).toBeVisible();
  await page.getByTestId("option-p11-3-1-spot-a").click();
  await expect(page.getByText("“since” dan keyin muddat emas, boshlangan vaqt keladi: since 2022.")).toBeVisible();
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await page.getByTestId("option-p11-3-1-spot-c").click();
  await next(page);
  await expect(page.getByTestId("p11-own-tap")).toBeDisabled(); // no facts yet
  await page.getByTestId("p11-field-city1").fill("Chirchiq");
  await page.getByTestId("p11-field-years").fill("six");
  await expect(page.getByTestId("p11-own-sentence")).toHaveText("I have been living in Chirchiq for six years.");
  await page.getByTestId("p11-own-tap").click();
  await expect(page.getByTestId("lesson-next")).toHaveText("2-tuzilma");
  await noHorizontalOverflow(page);
  await next(page);

  // Structures 2–5: a wrong pick on each of 2 and 3, so 3 are wrong in all and only 2 of 5 were right at first try
  for (const n of [2, 3, 4, 5]) {
    await expect(page.getByTestId("lesson-step")).toHaveText(`Tuzilma ${n}/5`);
    if (n === 2 || n === 3 || n === 4) await page.getByTestId(`option-p11-3-${n}-spot-b`).click();
    await page.getByTestId(`option-p11-3-${n}-spot-c`).click();
    await next(page);
    if (n === 4) await page.getByRole("button", { name: "quite old" }).click();
    await ownSentence(page);
    await next(page);
  }

  // 2 of 5 right at the first try → the rule card and a second set of five new items
  await onScreen(page, "p11-3-x");
  await expect(page.getByText("Eng ko’p xatolar", { exact: true })).toBeVisible();
  await next(page);
  await expect(page.getByText("I have been living with my grandparents since ten years.")).toBeVisible();
  for (const n of [1, 2, 3, 4, 5]) {
    await expect(page.getByTestId("lesson-step")).toHaveText(`Tuzilma ${n}/5`); // P1.1-B6: the extra set counts its own five
    await page.getByTestId(`option-p11-3-${n}-spot2-c`).click();
    await next(page);
  }

  // 3.7 recall: round 1 full, with the student's own facts; round 2 first letters; round 3 hidden
  await onScreen(page, "p11-3-r1");
  await expect(page.getByTestId("p12-round-text")).toContainText("I have been living in Chirchiq for six years.");
  // P1.1-B3: no space before punctuation after a highlighted detail ("Samarkand ,", "food .").
  expect(((await page.getByTestId("p12-round-text").textContent()) ?? "").replace(/\s+/g, " ")).not.toMatch(/\s[,.;:!?]/);
  await page.getByTestId("p12-round-tap").click();
  await next(page);
  // v2 (28 Dec): no first-letters round; round 3 (hidden) follows round 1.
  await onScreen(page, "p11-3-r3");
  await expect(page.getByText("10 yildan beri…")).toBeVisible();
  await expect(page.getByText("dan ancha…")).toBeVisible();
  await page.getByTestId("p12-round-peek").click();
  await page.getByTestId("p12-round-tap").click();
  await expect(page.getByTestId("p12-round-repeat")).toBeVisible();
  await page.getByTestId("p12-round-again").click();
  await page.getByTestId("p12-round-tap").click();
  await next(page);

  // 3.8: a peek in round 3 is not "done with no peek": no congratulation, a grey "Yana urinish" back to round 3
  await onScreen(page, "p11-3-done");
  await expect(page.getByText("✓ Tabriklayman!")).toHaveCount(0);
  await page.getByTestId("lesson-retry").click();
  await onScreen(page, "p11-3-r3");
  await page.getByTestId("p12-round-tap").click();
  await next(page);
  await expect(page.getByText("✓ Tabriklayman! 5 ta kuchli tuzilmani o’z gaplaringizda ishlata olasiz.")).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "5-darsga o’tish" })).toHaveAttribute("href", /\/learn\/part-1-1-lesson-4a/);
  await expect(page.getByRole("link", { name: "Keyinroq davom etaman" })).toHaveAttribute("href", /^\/dashboard(\?|$)/);
});

test("Part 1.1 lesson 3: all five right at the first try skips the second set; a peek in round 3 gives no congratulation", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/learn/part-1-1-lesson-3?mock=1");
  await next(page);
  for (const n of [1, 2, 3, 4, 5]) {
    await page.getByTestId(`option-p11-3-${n}-spot-c`).click();
    await next(page);
    await ownSentence(page);
    await next(page);
  }
  await onScreen(page, "p11-3-r1");
  await page.getByTestId("p12-round-tap").click();
  await next(page);
  await onScreen(page, "p11-3-r3");
  await page.getByTestId("p12-round-peek").click();
  await page.getByTestId("p12-round-tap").click();
  await expect(page.getByTestId("p12-round-repeat")).toBeVisible();
  await page.getByTestId("p12-round-continue").count(); // "Davom etish" shows only after 3 tries
  for (let i = 0; i < 2; i++) {
    await page.getByTestId("p12-round-again").click();
    await page.getByTestId("p12-round-peek").click();
    await page.getByTestId("p12-round-tap").click();
  }
  await page.getByTestId("p12-round-continue").click();
  await next(page);
  await onScreen(page, "p11-3-done");
  await expect(page.getByText("Tuzilmalarni o’rgandingiz. Hali to’liq esda qolmadi, bu normal holat", { exact: false })).toBeVisible();
  await expect(page.getByText("✓ Tabriklayman!")).toHaveCount(0);
  await expect(page.getByTestId("lesson-retry")).toHaveText("Yana urinish");
});

test("Part 1.1 lesson 0 is skipped for the 1-day plan", async ({ page }) => {
  await page.goto("/learn/part-1-1-lesson-0?mock=1&days=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-1-lesson-1");
});
