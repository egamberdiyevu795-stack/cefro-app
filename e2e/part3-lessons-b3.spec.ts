import { expect, test, type Page } from "@playwright/test";

/**
 * Part 3 lessons 5 and 6 and the Part 3 map (demo mode, no speech recognition: the student ticks the checks, as on a phone
 * without it). The microphone is Chromium's fake one, so the recordings are real but silent.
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

/** One topic of lesson 6 from its prep screen: start the minute, (pick two points per side), speak, stop. */
async function topic(page: Page, n: number, opts: { pick?: string[] } = {}) {
  await screenIs(page, `p3-6-${n}-prep`);
  await page.getByTestId("prep-start").click();
  for (const p of opts.pick ?? []) await page.getByTestId(`p3-prep-point-${p}`).click();
  await page.getByTestId("p3-prep-go").click();
  await screenIs(page, `p3-6-${n}-speak`);
  await page.waitForTimeout(400);
  await page.getByTestId("p3-answer-stop").click();
  await screenIs(page, `p3-6-${n}-result`);
}

test("the Part 3 map: lessons 0–6 in order, the first one current, reachable from the Darslar tab", async ({ page }) => {
  await page.goto("/lessons?mock=1");
  await expect(page.getByTestId("part3-lessons-link")).toBeVisible();
  await page.getByTestId("part3-lessons-link").click();
  await expect(page).toHaveURL(/\/learn\/part-3\?mock=1$/);
  const rows = page.getByTestId("lessons-map").locator("li[data-step]");
  await expect(rows).toHaveCount(8);
  await expect(rows.nth(0)).toHaveAttribute("data-step", "part-3-lesson-0");
  await expect(rows.nth(0)).toHaveAttribute("data-state", "current");
  await expect(rows.nth(7)).toContainText("Mashq va yakuniy sinov");
  await expect(rows.nth(6)).toContainText("Imtihon kuni qoidalari");
  await expect(rows.nth(7)).toHaveAttribute("data-state", "next");
  await page.getByTestId("map-part-3-lesson-0").click();
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-3-lesson-0");
  await noHorizontalOverflow(page);
});

test("the 1-day plan has no lesson 0: the map leaves it out and the lesson opens lesson 1", async ({ page }) => {
  await page.goto("/learn/part-3?mock=1&days=1");
  const rows = page.getByTestId("lessons-map").locator("li[data-step]");
  await expect(rows).toHaveCount(7);
  await expect(rows.nth(0)).toHaveAttribute("data-step", "part-3-lesson-1");
  await expect(rows.nth(0)).toHaveAttribute("data-state", "current");
  await page.goto("/learn/part-3-lesson-0?mock=1&days=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-3-lesson-1");
});

test("lesson 5: nine rule cards, one opens as a sheet, the shared cheat sheet, then lesson 6", async ({ page }) => {
  await page.goto("/learn/part-3-lesson-5?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-3-lesson-5");
  await expect(page.getByText("Imtihon kuni hamma narsa rejadagidek ketmasligi mumkin.", { exact: false })).toBeVisible();
  await expect(page.getByText("1:00 va hali FOR dasiz")).toBeVisible();
  await expect(page.getByText("Erta tugatdingiz")).toBeVisible();
  await page.getByText("1:00 va hali FOR dasiz").click();
  await expect(page.getByRole("dialog")).toContainText("Hozir “On the other hand…” ga o’ting");
  await expect(page.getByRole("dialog")).toContainText("On the other hand…");
  await expect(page.getByTestId("rule-consequence")).toHaveText("AGAINST aytilmasa, 6 balldan maksimal 3 ball");
  await page.getByTestId("rule-close").click();
  await page.getByTestId("lesson-cheat-sheet").click();
  await expect(page.getByRole("dialog")).toContainText("Bog’lovchi so’z esdan chiqdi");
  await expect(page.getByRole("dialog")).not.toContainText("Part 2");
  await page.keyboard.press("Escape");
  await noHorizontalOverflow(page);
  await next(page);
  await screenIs(page, "p3-5-done");
  await expect(page.getByText("✓ Endi har qanday holatda nima qilishni bilasiz. Oxirgi qadam: mashq va yakuniy sinov.")).toBeVisible();
  await expect(page.getByRole("link", { name: "6-darsga o’tish" })).toHaveAttribute("href", /^\/learn\/part-3-lesson-6(\?|$)/);
  await expect(page.getByRole("link", { name: "Keyinroq davom etaman" })).toHaveAttribute("href", /^\/dashboard(\?|$)/);
});

test("lesson 6: three topics with less help each time, then the final test next to nothing (no lesson 4 here), honest end", async ({ page }) => {
  await page.goto("/learn/part-3-lesson-6?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-3-lesson-6");
  await expect(page.getByText("Endi skeletni har xil mavzularda sinaymiz.", { exact: false })).toBeVisible();
  await expect(page.getByText("3 · Yakuniy sinov — Every student should learn a second foreign language at school")).toBeVisible();
  await next(page);

  // Topic 1 (easy): ready reasons under every point, points can be ticked.
  await screenIs(page, "p3-6-1-prep");
  await expect(page.getByTestId("p3-task")).toContainText("Children should learn to cook at school");
  await expect(page.getByTestId("p3-mini-chips").first()).toBeVisible();
  await page.getByTestId("prep-start").click();
  await expect(page.getByTestId("p3-prep-count")).toBeVisible();
  await page.getByTestId("p3-prep-go").click();
  await screenIs(page, "p3-6-1-speak");
  await page.waitForTimeout(400);
  await page.getByTestId("p3-answer-stop").click();
  await screenIs(page, "p3-6-1-result");
  await expect(page.getByText("Mana javobingiz:")).toBeVisible();
  for (const id of ["both", "reasons", "conclusion", "own"]) await page.getByTestId(`tick-${id}`).check();
  await next(page);
  await screenIs(page, "p3-6-1-done");
  await expect(page.getByText("1/3 tayyor")).toBeVisible();
  await expect(page.getByTestId("lesson-later")).toHaveText("Keyinroq davom etaman");
  await expect(page.getByTestId("lesson-later")).toHaveAttribute("href", /^\/dashboard(\?|$)/);
  await expect(page.getByText("Mavzu 1/3")).toBeVisible();
  await next(page);

  // Topic 2: the reasons are one tap away ("Yordam").
  await screenIs(page, "p3-6-2-prep");
  await expect(page.getByTestId("p3-task")).toContainText("Working from home is better than working in an office");
  await expect(page.getByTestId("p3-mini-chips")).toHaveCount(0);
  await page.getByTestId("prep-start").click();
  await page.getByTestId("p3-help").click();
  await expect(page.getByTestId("p3-reason-chips")).toContainText("xavfsizlik");
  await page.getByTestId("p3-prep-go").click();
  await screenIs(page, "p3-6-2-speak");
  await page.waitForTimeout(400);
  await page.getByTestId("p3-answer-stop").click();
  await screenIs(page, "p3-6-2-result");
  await next(page);
  await screenIs(page, "p3-6-2-done");
  await expect(page.getByText("2/3 tayyor")).toBeVisible();
  await next(page);

  // The final test: nothing to tick, no reasons, no banners; the skeleton can still be opened and is counted.
  await screenIs(page, "p3-6-3-prep");
  await expect(page.getByText("Endi yakuniy sinov. Yordam deyarli yo’q:", { exact: false })).toBeVisible();
  await expect(page.getByTestId("p3-task")).toContainText("Every student should learn a second foreign language at school");
  await page.getByTestId("prep-start").click();
  await expect(page.getByTestId("p3-prep-count")).toHaveCount(0);
  await expect(page.getByTestId("p3-help")).toHaveCount(0);
  await expect(page.getByTestId("p3-prep-point-students-are-already-overloaded")).toBeDisabled();
  await page.getByTestId("p3-prep-go").click();
  await screenIs(page, "p3-6-3-speak");
  await page.getByTestId("p3-peek").click();
  await page.getByTestId("p3-skeleton-sheet").click();
  await page.waitForTimeout(400);
  await page.getByTestId("p3-answer-stop").click();

  // Result: no lesson 4 stored in this browser, so the table has only the final column; ticks are the student's own.
  await screenIs(page, "p3-6-3-result");
  await expect(page.getByText("Mana javobingiz:")).toBeVisible();
  // Nothing heard: the shared self-check card comes first, then the table shows the student's marks.
  await expect(page.getByTestId("p3-compare-selfcheck")).toBeVisible();
  await page.getByTestId("p3-compare-confirm").click();
  const table = page.getByTestId("p3-compare");
  await expect(table).toHaveAttribute("data-has-lesson4", "no");
  await expect(table).toContainText("Sabablar (soni)");
  await expect(table).toContainText("Skeletga qaradingiz");
  await expect(table).toContainText("1 marta");
  await expect(page.getByTestId("p3-peek-note")).toHaveText("Imtihonda bu tugma bo’lmaydi. Keyingi safar qaramasdan urinib ko’ring.");
  await expect(page.getByText("Bu tekshiruv javobingiz strukturasini ko’radi. Grammatika va lug’atingizni baholamaydi.")).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveText("Qayta urinish");
  await noHorizontalOverflow(page);
  // Nothing ticked: the end is honest, no congratulation.
  await next(page);
  await screenIs(page, "p3-6-done");
  await expect(page.getByText("Part 3 darslari tugadi. Ba’zi joylar hali qiyin", { exact: false })).toBeVisible();
  await expect(page.getByText("✓ Tabriklayman!")).toHaveCount(0);
  await expect(page.getByText("Endi sizda Part 3 uchun to’liq usul bor: skelet, fikrni kengaytirish va imtihon kuni qoidalari.")).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveText("Yana urinish");
  await expect(page.getByRole("link", { name: "To’liq baho olish: Part 3 mock" })).toHaveAttribute("href", /^\/practice\/part3/);
  // Back to the final test, tick all four: now it is earned.
  await page.getByTestId("lesson-retry").click();
  await topic(page, 3);
  for (const id of ["both", "reasons", "conclusion", "own"]) await page.getByTestId(`tick-${id}`).check();
  await page.getByTestId("p3-compare-confirm").click();
  await next(page);
  await screenIs(page, "p3-6-done");
  await expect(page.getByText("✓ Tabriklayman! Part 3 darslari tugadi va yakuniy sinovda hamma tekshiruvlar ✓.")).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Bosh sahifaga" })).toHaveAttribute("href", /^\/dashboard(\?|$)/);
});

test("lesson 6 on a 1-day plan: only the final test", async ({ page }) => {
  await page.goto("/learn/part-3-lesson-6?mock=1&days=1");
  await screenIs(page, "p3-6-3-prep");
  await expect(page.getByText("Mavzu 1/3")).toHaveCount(0);
  await topic(page, 3);
  for (const id of ["both", "reasons", "conclusion", "own"]) await page.getByTestId(`tick-${id}`).check();
  await page.getByTestId("p3-compare-confirm").click();
  await next(page);
  await screenIs(page, "p3-6-done");
  await expect(page.getByText("✓ Tabriklayman!")).toBeVisible();
});
