import { expect, test, type Page } from "@playwright/test";

/** Part 3 lessons 0, 1, 2a and 2b (demo mode, no speech recognition: the tap-to-confirm way through, as on a phone without it). */
test.use({ viewport: { width: 360, height: 800 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
  });
});

const next = (page: Page) => page.getByTestId("lesson-next").click();
const noHorizontalOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const screenIs = (page: Page, id: string) => expect(page.getByTestId("lesson-player")).toHaveAttribute("data-screen", id);

/** Ticks every sentence of a round ("… aytdim"); the round passes with the last tick. */
async function tickAll(page: Page, count: number) {
  await expect(page.getByTestId("round-tap-list")).toBeVisible();
  for (let i = 0; i < count; i++) await page.getByTestId(`round-tick-${i}`).click();
}

test("lessons 0 and 1: method, roadmap, two secrets with honest feedback", async ({ page }) => {
  await page.goto("/learn/part-3-lesson-0?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-3-lesson-0");
  await expect(page.getByText("Part 3 — speakingning oxirgi va eng ko’p ball beradigan qismi")).toBeVisible();
  await expect(page.getByTestId("answer-map")).toHaveCount(0);
  // The example card in full, and a tap on a word shows its Uzbek meaning.
  await expect(page.getByTestId("p3-task")).toContainText("Students should be allowed to use phones at school.");
  await expect(page.getByTestId("p3-task")).toContainText("less face-to-face communication");
  await page.getByTestId("p3-word-information").click();
  await expect(page.getByTestId("p3-meaning")).toContainText("ma’lumot");
  await noHorizontalOverflow(page);
  await next(page);
  await expect(page.getByTestId("p3-skeleton")).toHaveAttribute("data-fill", "preview");
  await next(page);
  await expect(page.getByText("1-dars (3 daqiqa)")).toBeVisible();
  await expect(page.getByText("Hammasi ~55 daqiqa.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Ketdik!" }).click();

  // Lesson 1: a wrong first pick, then right ones; the fix must be got right.
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-3-lesson-1");
  await next(page);
  await screenIs(page, "p3-1-2");
  await expect(page.getByTestId("p3-task")).toContainText("Homework should be banned in schools.");
  await expect(page.getByTestId("audio-card")).toContainText("Many people think homework should be banned.");
  await expect(page.getByTestId("p3-play-l1-sherbek-for-only")).toBeEnabled(); // the browser's voice until Umid's recording is there
  await page.getByTestId("option-p3-1-sherbek-for").click();
  await screenIs(page, "p3-1-3");
  await expect(page.getByText("Afsuski, unday emas. Sherbek 3 ta FOR")).toBeVisible();
  await next(page);
  await screenIs(page, "p3-1-4");
  await expect(page.getByText("O’qib bersangiz, ingliz tilingiz qanday bo’lishidan qat’i nazar, 1 ball olasiz.")).toBeVisible();
  await expect(page.getByTestId("audio-card")).toHaveCount(2);
  await page.getByTestId("option-p3-1-both-sherbek").click();
  await screenIs(page, "p3-1-5");
  await expect(page.getByText("To’g’ri! Dilnoza ekrandagi gaplarni o’qib berdi")).toBeVisible();
  await expect(page.getByTestId("p3-task")).toBeVisible();
  await next(page);
  await screenIs(page, "p3-1-6");
  await expect(page.getByTestId("p3-task").locator("[data-highlight]")).toHaveText("teaches independence");
  await page.getByTestId("option-p3-1-fix-a").click();
  await expect(page.getByText("Bu ekrandagi gapning o’zi, ya’ni o’qib berish.")).toBeVisible();
  await expect(page.getByTestId("option-p3-1-fix-a")).toBeDisabled();
  await expect(page.getByTestId("lesson-next")).toHaveCount(0); // not until it is right
  await page.getByTestId("option-p3-1-fix-b").click();
  await expect(page.getByText("To’g’ri! O’z so’zlaringiz + sabab.")).toBeVisible();
  await next(page);
  await expect(page.getByText("Natijangiz: 1 / 3 birinchi urinishda, 3 / 3 bajarildi")).toBeVisible();
  await expect(page.getByRole("link", { name: "2-darsga o’tish" })).toBeVisible();
});

test("lessons 2a and 2b: the skeleton, three rounds that get harder, the notebook and an honest milestone", async ({ page }) => {
  await page.goto("/learn/part-3-lesson-2a?mock=1");
  // The answer map from the first screen: "0 soniya tayyor" (no clock); the 1:00 and 1:45 marks come once a part is built.
  await expect(page.getByTestId("answer-map-covered")).toHaveText("0 soniya tayyor");
  await expect(page.getByTestId("answer-map-markers")).toHaveCount(0);
  await expect(page.getByTestId("answer-map").locator("li")).toHaveText(["Kirish", "Tarafdor", "Qarshi", "Xulosa"]);
  await expect(page.getByTestId("p3-skeleton")).toHaveAttribute("data-fill", "gaps");
  await expect(page.getByTestId("p3-skeleton").locator("[data-score-line]")).toHaveCount(7);
  await expect(page.getByTestId("p3-skeleton")).toContainText("{advantages / disadvantages}");
  await noHorizontalOverflow(page);
  await next(page);
  await screenIs(page, "p3-2a-2");
  await expect(page.getByTestId("answer-map-markers")).toHaveText("1:001:45");
  await expect(page.getByTestId("p3-task")).toContainText("Students should be allowed to use phones at school.");
  await expect(page.getByTestId("p3-skeleton")).toHaveAttribute("data-fill", "ideas");
  await expect(page.getByTestId("p3-play-l2-model-card1")).toBeEnabled();
  await next(page);

  // Round 1: everything shown; read aloud; goes on by itself.
  await screenIs(page, "p3-2a-r1");
  await expect(page.getByTestId("p3-task")).toBeVisible();
  await expect(page.getByTestId("round-text")).toContainText("These days, many people argue that");
  await tickAll(page, 5);
  // Round 2: first letters only; ideas and labels stay.
  await screenIs(page, "p3-2a-r2");
  await expect(page.getByTestId("round-text")).not.toContainText("These days");
  await expect(page.getByTestId("round-text")).toContainText("students should be allowed to use phones at school");
  await expect(page.getByTestId("round-text")).toContainText("TARAFDOR");
  await tickAll(page, 5);
  await next(page);
  // Round 3: hidden; a peek ends the round with "Ko’rishsiz yana bir marta".
  await screenIs(page, "p3-2a-r3");
  await page.getByTestId("round-peek").click();
  await expect(page.getByTestId("round-text")).toContainText("These days");
  await tickAll(page, 5);
  await expect(page.getByTestId("round-repeat")).toContainText("Ko’rishsiz yana bir marta");
  await page.getByTestId("round-repeat-again").click();
  await tickAll(page, 5);
  await next(page);
  await screenIs(page, "p3-2a-done");
  await expect(page.getByText("✓ Skeletning birinchi yarmi tayyor!")).toBeVisible();
  await expect(page.getByTestId("answer-map").locator("li").first()).toHaveAttribute("data-state", "done");
  await page.getByRole("link", { name: "2-qismga o’tish" }).click();

  // Lesson 2b: the second half, a peek in round 3 gives the honest message, a clean retry the milestone.
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-3-lesson-2b");
  await expect(page.getByTestId("p3-skeleton")).toContainText("phones distract students from lessons");
  await next(page);
  await screenIs(page, "p3-2b-r1");
  await tickAll(page, 5);
  await screenIs(page, "p3-2b-r2");
  await tickAll(page, 5);
  await next(page);
  await screenIs(page, "p3-2b-r3");
  await page.getByTestId("round-peek").click();
  await tickAll(page, 5);
  await page.getByTestId("round-repeat-again").click();
  await tickAll(page, 5);
  await next(page);
  await screenIs(page, "p3-2b-notebook");
  await expect(page.getByText("Fikrlar o’rniga bo’sh qavs qoldiring: ( ).")).toBeVisible();
  await next(page);
  await screenIs(page, "p3-2b-compare");
  await expect(page.getByTestId("p3-skeleton")).toHaveAttribute("data-fill", "parens");
  await expect(page.getByText("Endi solishtiring.", { exact: false })).toBeVisible();
  await next(page);
  await screenIs(page, "p3-2b-done");
  await expect(page.getByText("Skeletning asosini o’rgandingiz. Hali to’liq esda qolmadi")).toBeVisible();
  await expect(page.getByText("✓ Skelet tayyor!")).toHaveCount(0);
  await expect(page.getByTestId("lesson-retry")).toHaveText("Yana urinish");
  await page.getByTestId("lesson-retry").click();
  await screenIs(page, "p3-2b-r3");
  await tickAll(page, 5);
  await next(page);
  await screenIs(page, "p3-2b-notebook");
  await next(page);
  await next(page);
  await expect(page.getByText("✓ Skelet tayyor! Endi har qanday Part 3 mavzusini")).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveCount(0);
  await expect(page.getByTestId("answer-map").locator("li[data-state=done]")).toHaveCount(4);
  await expect(page.getByRole("link", { name: "3-darsga o’tish" })).toBeVisible();
  await noHorizontalOverflow(page);
});

test("lesson 2b: without a notebook the student moves on and is reminded at the end", async ({ page }) => {
  await page.goto("/learn/part-3-lesson-2b?mock=1");
  await next(page);
  for (const round of ["p3-2b-r1", "p3-2b-r2", "p3-2b-r3"]) {
    await screenIs(page, round);
    await tickAll(page, 5);
    if (round !== "p3-2b-r1") await next(page);
  }
  await screenIs(page, "p3-2b-notebook");
  await page.getByTestId("lesson-skip").click();
  await screenIs(page, "p3-2b-done");
  await expect(page.getByText("Daftaringizga skeletni qo’lda yozib qo’ying.", { exact: false })).toBeVisible();
  await expect(page.getByText("✓ Skelet tayyor!")).toBeVisible();
});
