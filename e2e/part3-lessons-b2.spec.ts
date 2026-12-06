import { expect, test, type Page } from "@playwright/test";

/**
 * Part 3 lessons 3 and 4 (demo mode, no speech recognition: the student ticks the checks, as on a phone without it).
 * The microphone is Chromium's fake one, so the recordings are real but silent.
 */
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

/** One spoken take with no speech check: speak, stop, then tick what was said. */
async function say(page: Page, ticks: string[], testIds: { start: string; stop: string; confirm?: string }) {
  await page.getByTestId(testIds.start).click();
  await page.waitForTimeout(400);
  await page.getByTestId(testIds.stop).click();
  for (const id of ticks) await page.getByTestId(`tick-${id}`).check();
  if (testIds.confirm) await page.getByTestId(testIds.confirm).click();
}

test("lesson 3: two steps, build by tapping with honest feedback, then say three points; the milestone follows the checks", async ({ page }) => {
  await page.goto("/learn/part-3-lesson-3?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-3-lesson-3");
  await expect(page.getByText("Ekrandagi fikrlar qisqa bo’ladi: “cleaner air”, “less traffic”. Ular to’liq gap emas.")).toBeVisible();
  await expect(page.getByTestId("p3-task")).toContainText("Public transport in cities should be free.");
  await expect(page.getByTestId("p3-task").locator("[data-highlight]")).toHaveText("cleaner air");
  await expect(page.getByText("1 · To’liq gap qanday bo’ladi:")).toBeVisible();
  await expect(page.getByTestId("p3-reason-chips")).toContainText("sog’liq");
  await expect(page.getByTestId("p3-reasons")).toContainText("people would be healthier");
  await page.getByTestId("p3-word-traffic").click();
  await expect(page.getByTestId("p3-meaning")).toContainText("tirbandlik");
  await noHorizontalOverflow(page);
  await next(page);

  // 3.2 point 1 (FOR): a wrong full sentence fades, step 2 opens only after step 1 is right.
  await screenIs(page, "p3-3-build-1");
  await expect(page.getByTestId("p3-task").locator("[data-highlight]")).toHaveText("less traffic");
  await expect(page.getByTestId("option-p3-3-build-1-s2-0")).toHaveCount(0);
  await page.getByTestId("option-p3-3-build-1-s1-0").click();
  await expect(page.getByText("Bu ekrandagi gapning o’zi.")).toBeVisible();
  await expect(page.getByText("Qayta urinib ko’ring")).toBeVisible();
  await expect(page.getByTestId("option-p3-3-build-1-s1-0")).toBeDisabled();
  await expect(page.getByTestId("option-p3-3-build-1-s2-0")).toHaveCount(0);
  await page.getByTestId("option-p3-3-build-1-s1-1").click();
  await expect(page.getByText("To’g’ri!")).toBeVisible();
  await expect(page.getByText("Endi sabab tanlang:")).toBeVisible();
  await page.getByTestId("option-p3-3-build-1-s2-2").click();
  await expect(page.getByText("Bu faqat o’zingiz haqingizda, sabab emas.")).toBeVisible();
  await expect(page.getByTestId("option-p3-3-build-1-s2-1")).toContainText("vaqt");
  await page.getByTestId("option-p3-3-build-1-s2-1").click();

  // Point 2 (AGAINST) opens by itself; the only button comes after it.
  await screenIs(page, "p3-3-build-2");
  await expect(page.getByTestId("p3-task").locator("[data-highlight]")).toHaveText("very expensive for the government");
  await expect(page.getByText("Endi qarshi tomondan. Qaysi biri to’liq gap?")).toBeVisible();
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await page.getByTestId("option-p3-3-build-2-s1-2").click();
  await expect(page.getByText("Bu fikrning teskarisi.")).toBeVisible();
  await page.getByTestId("option-p3-3-build-2-s1-1").click();
  await page.getByTestId("option-p3-3-build-2-s2-2").click();
  await expect(page.getByText("Bu sabab fikrni tushuntirmaydi.")).toBeVisible();
  await page.getByTestId("option-p3-3-build-2-s2-0").click();
  await expect(page.getByTestId("lesson-next")).toHaveText("Endi gapirib ko’ring");
  await next(page);

  // 3.3: three points, one at a time; the timer starts only on the tap.
  await screenIs(page, "p3-3-say");
  await expect(page.getByTestId("p3-say-header")).toHaveText("Fikr 1/3");
  await expect(page.getByTestId("p3-task").locator("[data-highlight]")).toHaveText("helps poor families");
  await expect(page.getByTestId("p3-say-clock")).toHaveText("0:00");
  await page.waitForTimeout(1200);
  await expect(page.getByTestId("p3-say-clock")).toHaveText("0:00");
  await page.getByTestId("p3-say-help").click();
  await expect(page.getByTestId("p3-reason-chips")).toContainText("xavfsizlik");
  await say(page, ["full", "reason"], { start: "p3-say-start", stop: "p3-say-stop", confirm: "p3-say-confirm" });
  await expect(page.getByText("✓ Zo’r! Fikr + sabab.")).toBeVisible();
  await page.getByTestId("p3-say-next").click();
  await expect(page.getByTestId("p3-say-header")).toHaveText("Fikr 2/3");
  // Point 2: no reason → the amber line, a retry; the student may also go on.
  await say(page, ["full"], { start: "p3-say-start", stop: "p3-say-stop", confirm: "p3-say-confirm" });
  await expect(page.getByText("Sabab yo’q: “This is because…” qo’shing.")).toBeVisible();
  await expect(page.getByTestId("p3-say-row-reason")).toHaveAttribute("data-ok", "no");
  await expect(page.getByTestId("lesson-next")).toHaveCount(0); // the lesson is not done until the third point
  await page.getByTestId("p3-say-retry").click();
  await say(page, ["full", "reason"], { start: "p3-say-start", stop: "p3-say-stop", confirm: "p3-say-confirm" });
  await page.getByTestId("p3-say-next").click();
  await expect(page.getByTestId("p3-say-header")).toHaveText("Fikr 3/3");
  await say(page, [], { start: "p3-say-start", stop: "p3-say-stop", confirm: "p3-say-confirm" });
  await expect(page.getByTestId("p3-say-result")).toHaveAttribute("data-ok", "no");
  await next(page); // never blocks
  await screenIs(page, "p3-3-done");
  // 2 of 3 points had a sentence and a reason: the milestone is earned.
  await expect(page.getByText("✓ Tabriklayman! Endi istalgan qisqa fikrni to’liq gapga aylantirib, sabab qo’sha olasiz.")).toBeVisible();
  await expect(page.getByText("5 ta tayyor sababni daftaringizdagi skelet ostiga yozib qo’ying va yodlab oling.")).toBeVisible();
  await expect(page.getByRole("link", { name: "4-darsga o’tish" })).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveCount(0);
  await noHorizontalOverflow(page);
});

test("lesson 3: with fewer than 2 good points there is no congratulation, only a retry", async ({ page }) => {
  await page.goto("/learn/part-3-lesson-3?mock=1");
  await next(page);
  await page.getByTestId("option-p3-3-build-1-s1-1").click();
  await page.getByTestId("option-p3-3-build-1-s2-0").click();
  await page.getByTestId("option-p3-3-build-2-s1-1").click();
  await page.getByTestId("option-p3-3-build-2-s2-0").click();
  await next(page);
  for (let i = 0; i < 3; i++) {
    await say(page, i === 0 ? ["full", "reason"] : [], { start: "p3-say-start", stop: "p3-say-stop", confirm: "p3-say-confirm" });
    if (i < 2) await page.getByTestId(i === 0 ? "p3-say-next" : "p3-say-skip").click();
  }
  await next(page);
  await screenIs(page, "p3-3-done");
  await expect(page.getByText("Usulni o’rgandingiz, lekin hali to’liq chiqmadi, bu normal holat.", { exact: false })).toBeVisible();
  await expect(page.getByText("✓ Tabriklayman!")).toHaveCount(0);
  await page.getByTestId("lesson-retry").click();
  await screenIs(page, "p3-3-say");
  await expect(page.getByTestId("p3-say-header")).toHaveText("Fikr 1/3");
});

test("lesson 4: the minute waits for the tap, the answer is timed with the map, the checks and hints are free, the other side's conclusion, an honest milestone, then lesson 5", async ({ page }) => {
  await page.goto("/learn/part-3-lesson-4?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-3-lesson-4");
  await expect(page.getByTestId("p3-task")).toContainText("Public transport in cities should be free.");
  await expect(page.getByText("Endi hammasini birlashtiramiz: imtihondagidek 1 daqiqa tayyorlanish va 2 daqiqa gapirish.")).toBeVisible();
  await expect(page.getByText("3 · Xulosada qaysi tomon kuchliroq?")).toBeVisible();
  await next(page);

  // 4.2: paused at 1:00 until the tap.
  await screenIs(page, "p3-4-prep");
  await expect(page.getByText("Muhim: KIRISH va FOR tomonni 1 daqiqa ichida tugating.", { exact: false })).toBeVisible();
  await expect(page.getByTestId("prep-clock")).toHaveText("1:00");
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("prep-clock")).toHaveText("1:00");
  await expect(page.getByTestId("p3-prep-go")).toHaveCount(0);
  await page.getByTestId("prep-start").click();
  await expect(page.getByTestId("p3-prep-count")).toHaveText("FOR 0/2 · AGAINST 0/2");
  await page.getByTestId("p3-prep-point-less-traffic").click();
  await page.getByTestId("p3-prep-point-helps-poor-families").click();
  await page.getByTestId("p3-prep-point-higher-taxes-for-everyone").click();
  await expect(page.getByTestId("p3-prep-count")).toHaveText("FOR 2/2 · AGAINST 1/2");
  await page.getByTestId("p3-prep-point-cleaner-air").click(); // a third FOR is not taken
  await expect(page.getByTestId("p3-prep-count")).toHaveText("FOR 2/2 · AGAINST 1/2");
  await page.getByText("disadvantages", { exact: true }).click();
  await page.getByTestId("p3-peek").click();
  await expect(page.getByTestId("p3-skeleton-sheet")).toContainText("On the other hand,");
  await page.getByTestId("p3-skeleton-sheet").click();
  await expect(page.getByTestId("p3-skeleton-sheet")).toHaveCount(0);
  await noHorizontalOverflow(page);
  await page.getByTestId("p3-prep-go").click();

  // 4.3: speaking starts by itself after the tap; the answer map, the chosen points, a counted peek.
  await screenIs(page, "p3-4-speak");
  await expect(page.getByTestId("p3-answer")).toHaveAttribute("data-phase", "recording");
  await expect(page.getByTestId("answer-map-covered")).toContainText("tayyor");
  await expect(page.getByTestId("p3-chosen")).toContainText("less traffic");
  await expect(page.getByTestId("p3-chosen")).toContainText("higher taxes for everyone");
  await page.getByTestId("p3-peek").click();
  await expect(page.getByTestId("p3-skeleton-sheet")).toBeVisible();
  await page.getByTestId("p3-skeleton-sheet").click();
  await expect(page.getByTestId("p3-answer")).toHaveAttribute("data-peeks", "1");
  await page.waitForTimeout(500);
  await page.getByTestId("p3-answer-stop").click();

  // 4.4: no speech check here, so the student ticks the same checks; a short answer shows its hint, closed until tapped.
  await screenIs(page, "p3-4-result");
  await expect(page.getByText("Mana javobingiz:")).toBeVisible();
  await expect(page.getByTestId("p3-result")).toHaveAttribute("data-heard", "no");
  await expect(page.getByTestId("p3-time")).toContainText("Vaqt: 0:0");
  await expect(page.getByTestId("p3-time")).toContainText("/ 2:00 · Skeletga qaradingiz: 1 marta");
  await expect(page.getByTestId("p3-hint-short")).toContainText("Javob biroz qisqa");
  await expect(page.getByTestId("p3-hint-body-short")).toHaveCount(0);
  await page.getByTestId("p3-hint-short").getByRole("button").click();
  await expect(page.getByTestId("p3-hint-short").getByRole("button")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("p3-hint-body-short")).toContainText("Har bir fikrga bitta sabab qo’shing");
  await expect(page.getByTestId("p3-hint-oneSide")).toBeVisible(); // "on the other hand" is not ticked yet
  for (const id of ["both", "reasons", "conclusion", "own"]) await page.getByTestId(`tick-${id}`).check();
  await expect(page.getByTestId("p3-hint-oneSide")).toHaveCount(0);
  await expect(page.getByTestId("lesson-retry")).toHaveText("Qayta urinish");
  await noHorizontalOverflow(page);
  await next(page);

  // 4.5: the student picked disadvantages, so the practice is advantages.
  await screenIs(page, "p3-4-flip");
  await expect(page.getByText("Hozir siz disadvantages ni tanladingiz.", { exact: false })).toBeVisible();
  await expect(page.getByText("faqat 2 ta joyni almashtirasiz", { exact: false })).toBeVisible();
  await expect(page.getByText("Sabab o’rniga FOR tomondagi fikrlardan birini qo’ying.", { exact: false })).toBeVisible();
  await page.getByTestId("p3-flip-example").click();
  await expect(page.getByTestId("p3-flip-example-text")).toHaveText("…because it helps poor families.");
  await page.getByTestId("p3-flip-start").click();
  await page.waitForTimeout(300);
  await page.getByTestId("p3-flip-stop").click();
  await page.getByTestId("tick-side").check();
  await page.getByTestId("tick-reason").check();
  await page.getByTestId("p3-flip-confirm").click();
  await expect(page.getByText("✓ Zo’r! Endi xulosani istalgan tomonga aytishingiz mumkin.")).toBeVisible();
  await next(page);

  // 4.6: all four checks ✓, so the milestone is earned; the last button opens lesson 5, with the small way home.
  await screenIs(page, "p3-4-done");
  await expect(page.getByTestId("answer-map-covered")).toHaveText("2 daqiqa tayyor");
  await expect(page.getByTestId("answer-map").locator("li[data-state=done]")).toHaveCount(4);
  await expect(page.getByText("✓ Tabriklayman! Birinchi to’liq Part 3 javobingiz tayyor: 2 daqiqa.")).toBeVisible();
  await expect(page.getByTestId("p3-my-answer")).toContainText("To’liq javobimni ko’rish");
  await expect(page.getByTestId("lesson-retry")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "5-darsga o’tish" })).toHaveAttribute("href", /^\/learn\/part-3-lesson-5(\?|$)/);
  await expect(page.getByRole("link", { name: "Keyinroq davom etaman" })).toHaveAttribute("href", /^\/dashboard(\?|$)/);
  await noHorizontalOverflow(page);
});

test("lesson 4: an answer that misses a check gets no congratulation and goes back to the minute; the time running out starts speaking by itself", async ({ page }) => {
  await page.clock.install();
  await page.goto("/learn/part-3-lesson-4?mock=1");
  await next(page);
  await page.getByTestId("prep-start").click();
  await page.clock.runFor(61_000);
  // 0:00: speaking starts without a tap.
  await screenIs(page, "p3-4-speak");
  await expect(page.getByTestId("p3-answer")).toHaveAttribute("data-phase", "recording");
  await page.getByTestId("p3-answer-stop").click();
  await screenIs(page, "p3-4-result");
  await page.getByTestId("tick-reasons").check(); // everything else stays unticked
  await page.getByTestId("p3-compare-confirm").click();
  await expect(page.getByTestId("p3-hint-oneSide")).toBeVisible();
  await next(page);
  await screenIs(page, "p3-4-flip");
  // The student picked nothing in the minute: advantages, so the practice is disadvantages.
  await expect(page.getByText("Hozir siz advantages ni tanladingiz.", { exact: false })).toBeVisible();
  await page.getByTestId("p3-flip-example").click();
  await expect(page.getByTestId("p3-flip-example-text")).toHaveText("…because free transport would cost the government too much money.");
  await page.getByTestId("p3-flip-start").click();
  await page.getByTestId("p3-flip-stop").click();
  await page.getByTestId("p3-flip-confirm").click(); // nothing ticked
  await expect(page.getByText("Xulosada “disadvantages” va “because” so’zlari kerak.")).toBeVisible();
  await page.getByTestId("p3-flip-retry").click();
  await page.getByTestId("p3-flip-start").click();
  await page.getByTestId("p3-flip-stop").click();
  await page.getByTestId("tick-side").check();
  await page.getByTestId("tick-reason").check();
  await page.getByTestId("p3-flip-confirm").click();
  await next(page);
  await screenIs(page, "p3-4-done");
  await expect(page.getByText("Birinchi to’liq urinish tugadi, lekin hali hamma qism chiqmadi", { exact: false })).toBeVisible();
  await expect(page.getByText("✓ Tabriklayman!")).toHaveCount(0);
  await expect(page.getByTestId("answer-map")).toHaveCount(0);
  await page.getByTestId("lesson-retry").click();
  await screenIs(page, "p3-4-prep");
  await expect(page.getByTestId("prep-clock")).toHaveText("1:00");
});
