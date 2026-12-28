import { expect, test, type Page } from "@playwright/test";

/*
 * Part 1.2 lessons 4–6 and the Part 1.2 map in mock mode, on a phone-sized screen, with no speech recognition (the
 * self-check fallback every lesson keeps). Timers start only on a tap; the clock is driven by the test.
 */
test.use({ viewport: { width: 360, height: 800 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
    // No browser voice either: each question then goes straight to its preparation (reading it takes no time).
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    // The dev server's own badge (bottom left, not in production) would sit over buttons on a phone.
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
const task = (page: Page) => page.getByTestId("p12-full-task");

/**
 * Runs the three questions of a whole task: each is read aloud (no voice here, so at once), then its preparation, then
 * the recording, and the next follows by itself. `during` checks the screen at fixed moments of each answer.
 */
async function runTask(page: Page, during?: { q4At16?: () => Promise<void>; q4At31?: () => Promise<void>; followAt21?: (i: number) => Promise<void> }) {
  await page.getByTestId("p12-full-start").click();
  await expect(task(page).getByTestId("p12-question")).toHaveText("“What can you see in these pictures?”");
  // Question 4: 10 s preparation, 45 s answer.
  await expect(task(page)).toHaveAttribute("data-run", "prep");
  await page.clock.runFor(10_500);
  await expect(task(page)).toHaveAttribute("data-run", "speak");
  await page.clock.runFor(6_000);
  await during?.q4At16?.();
  await page.clock.runFor(15_000);
  await during?.q4At31?.();
  await page.clock.runFor(15_000);
  // Questions 5 and 6: read aloud, 5 s preparation, 30 s answer, then the next one by itself.
  for (const i of [5, 6]) {
    await expect(task(page).getByTestId("p12-full-question")).toHaveAttribute("data-index", String(i - 4));
    await expect(task(page)).toHaveAttribute("data-run", "prep");
    await page.clock.runFor(5_500);
    await expect(task(page)).toHaveAttribute("data-run", "speak");
    await page.clock.runFor(22_000);
    await during?.followAt21?.(i);
    await page.clock.runFor(9_000);
  }
  await expect(task(page)).toHaveAttribute("data-phase", "selfcheck");
}

test("Part 1.2 lessons 4–6 and the map: a whole task, the rules, practice and the final test next to lesson 4", async ({ page }) => {
  test.setTimeout(300_000);
  await page.clock.install();

  // Step 1 has no ‹ (✕ exits); lesson 3's last screen leads on to lesson 4.
  await page.goto("/learn/part-1-2-lesson-4?mock=1");
  await expect(page.getByTestId("lesson-back")).toHaveAttribute("aria-label", "Orqaga");
  await page.goto("/learn/part-1-2-lesson-3?mock=1&at=end");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-3");
  await onScreen(page, "p12-3-done");
  await page.getByRole("link", { name: "4-darsga o’tish" }).click();

  // Lesson 4 · To’liq 1.2 (pair C): nothing starts before “Boshlash”.
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-4");
  await expect(page.getByText("Endi hammasini birlashtiramiz: imtihondagidek 3 ta savol ketma-ket.")).toBeVisible();
  await expect(page.getByText("qo’shimcha savollar (5, 6) — 5 + 30 soniya")).toBeVisible();
  await expect(page.getByTestId("p12-pictures")).toHaveAttribute("data-pair", "C");
  await expect(task(page)).toHaveAttribute("data-phase", "idle");
  await expect(task(page).getByTestId("p12-answer-map").locator("li[data-state=empty]")).toHaveCount(3);
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await page.clock.runFor(30_000);
  await expect(task(page)).toHaveAttribute("data-phase", "idle");
  await noHorizontalOverflow(page);
  await runTask(page, {
    q4At16: async () => {
      await expect(task(page).getByTestId("p12-banner")).toHaveText("0:15 → Ikkinchi rasm");
      await expect(task(page).getByTestId("p12-answer-map").locator("li").first()).toHaveAttribute("data-state", "progress");
    },
    q4At31: () => expect(task(page).getByTestId("p12-banner")).toHaveText("0:30 → Farq"),
    followAt21: async (i) => {
      await expect(task(page).getByTestId("p12-banner")).toHaveText("0:20 → Tugating");
      await expect(task(page).getByTestId("p12-answer-map").locator("li[data-state=done]")).toHaveCount(i - 4);
    },
  });
  // Self-check (no speech recognition): the same rows; question 6 without the right pattern.
  await page.getByTestId("p12-tick-both").check();
  await page.getByTestId("p12-tick-skeleton").check();
  await page.getByTestId("p12-tick-word-crowded").click();
  await page.getByTestId("p12-tick-pattern-5").check();
  await page.getByTestId("p12-tick-first-5").check();
  await page.getByTestId("p12-selfcheck-confirm").click();
  await expect(page.getByText("Mana javobingiz:")).toBeVisible();
  await expect(page.getByTestId("p12-row-both")).toHaveAttribute("data-ok", "true");
  await expect(page.getByTestId("p12-row-pattern-6")).toHaveAttribute("data-ok", "false");
  await expect(page.getByTestId("p12-result-4").getByTestId("p12-row-time")).toContainText("0:45 / 0:45");
  await expect(page.getByTestId("p12-result-all")).toContainText("Yaxshiroq so’zlar: 1 ta · Skeletga qaradingiz: 0 marta");
  const hint = page.getByTestId("p12-hint").filter({ hasText: "Boshqa qolip kerak edi" });
  await expect(hint).toContainText("“Which do you prefer…?” — bu tanlash haqidagi savol: “I prefer…, mainly because…”");
  await expect(page.getByText("Bu tekshiruv javobingiz tuzilishini ko’radi. Grammatika va lug’atingizni baholamaydi.")).toBeVisible();
  await expect(page.getByTestId("p12-again")).toBeVisible();
  await noHorizontalOverflow(page);
  await next(page);
  await onScreen(page, "p12-4-done");
  await expect(page.locator('[data-tone="good"]')).toContainText("✓ Tabriklayman! Birinchi to’liq Part 1.2 javobingiz tayyor.");
  // v2 (28 Dec): lesson 4 leads to the free AI test (5-dars); lesson 5 (6-dars) is opened directly here.
  await expect(page.getByRole("link", { name: "5-darsga o’tish" })).toHaveAttribute("href", /\/learn\/part-1-2-lesson-7/);
  await page.goto("/learn/part-1-2-lesson-5?mock=1");

  // Lesson 5 · Imtihon kuni qoidalari: eleven rule cards, each opening its sheet on the same screen.
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-5");
  await expect(page.getByTestId("rule-cards").locator("li")).toHaveCount(11);
  await page.getByTestId("rule-contrast").click();
  await expect(page.getByTestId("rule-fix")).toHaveText("Gapingizni tugating: “In contrast, the second picture shows…”");
  await expect(page.getByTestId("rule-words")).toContainText("In contrast, the second picture shows…");
  await expect(page.getByTestId("rule-consequence")).toHaveText("Faqat bitta rasm → to’liq bo’lmagan javob");
  await expect(page.getByTestId("rule-example").getByTestId("p12-pictures")).toHaveAttribute("data-pair", "C");
  await expect(page.getByTestId("rule-listen")).toContainText("Misolni tinglash");
  await page.getByTestId("rule-practice").click();
  await page.getByTestId("rule-done").click();
  await expect(page.getByTestId("rule-result")).toHaveAttribute("data-ok", "true");
  await page.getByTestId("rule-close").click();
  await page.getByTestId("rule-grammar").click();
  await expect(page.getByTestId("rule-words")).toHaveCount(0);
  await expect(page.getByTestId("rule-consequence")).toHaveText("Ko’p tuzatish → ravonlik pasayadi, vaqt ketadi");
  await page.getByTestId("rule-close").click();
  await next(page);
  await onScreen(page, "p12-5-done");
  await expect(page.locator('[data-tone="good"]')).toContainText("✓ Endi har qanday holatda nima qilishni bilasiz. Oxirgi qadam: mashq va yakuniy sinov.");
  await page.getByRole("link", { name: "7-darsga o’tish" }).click();

  // Lesson 6 · Mashq va yakuniy sinov: “Mavzu 1/3”, a 3-segment bar, less help each time.
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-6");
  await expect(page.getByText("3 · Yakuniy sinov — reading vs watching TV")).toBeVisible();
  await next(page);

  // Task 1 · Oson (pair D): picture-word chips and the question type named.
  await onScreen(page, "p12-6-oson");
  await expect(page.getByTestId("lesson-step")).toHaveText("Mavzu 1/3");
  await expect(page.getByTestId("card-progress").locator("> span")).toHaveCount(3);
  await expect(page.getByTestId("p12-pictures")).toHaveAttribute("data-pair", "D");
  await expect(task(page).getByTestId("p12-word-chips")).toBeVisible();
  await runTask(page, {
    followAt21: (i) => expect(task(page).getByTestId("p12-question-type")).toHaveText(i === 5 ? "Sabab" : "O’zingiz haqingizda"),
  });
  await page.getByTestId("p12-selfcheck-confirm").click();
  await expect(page.getByTestId("p12-task-note")).toHaveText("1/3 tayyor");
  await expect(page.getByTestId("p12-stop")).toHaveText("Keyinroq davom etaman");
  await next(page);

  // Task 2 · O’rtacha (pair E): “So’zlar” one tap away, no type names.
  await onScreen(page, "p12-6-ortacha");
  await expect(page.getByTestId("lesson-step")).toHaveText("Mavzu 2/3");
  await expect(task(page).getByTestId("p12-word-chips")).toHaveCount(0);
  await expect(task(page).getByTestId("p12-words")).toBeVisible();
  await runTask(page, { followAt21: () => expect(task(page).getByTestId("p12-question-type")).toHaveCount(0) });
  await page.getByTestId("p12-selfcheck-confirm").click();
  await expect(page.getByTestId("p12-task-note")).toHaveText("2/3 tayyor");
  await next(page);

  // Tezkor savollar: six qo’shimcha savollar in a row (type, 5 s + 30 s, free check); no O’zbekcha row here.
  await onScreen(page, "p12-6-drill");
  await expect(page.getByRole("heading", { name: "Tezkor savollar" })).toBeVisible();
  await expect(page.locator("details")).toHaveCount(0);
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  const drillTypes = ["sabab", "tanlash", "ozim", "sabab", "tanlash", "ozim"];
  for (let i = 0; i < drillTypes.length; i++) {
    await expect(page.getByTestId("p12-drill")).toHaveAttribute("data-index", String(i));
    await page.getByTestId(`p12-type-${drillTypes[i]}`).click();
    await page.clock.runFor(5_500);
    await page.clock.runFor(31_000);
    await page.getByTestId("p12-tick-pattern").check();
    await page.getByTestId("p12-tick-first").check();
    await page.getByTestId("p12-selfcheck-confirm").click();
    if (i < drillTypes.length - 1) await page.getByTestId("p12-drill-next").click();
  }
  await next(page);

  // Task 3 · Yakuniy sinov (pair G): no banners, no words, no type; one look at the skeleton is counted.
  await onScreen(page, "p12-6-yakuniy");
  await expect(page.getByTestId("lesson-step")).toHaveText("Mavzu 3/3");
  await expect(page.getByText("Endi yakuniy sinov. Yordam deyarli yo’q", { exact: false })).toBeVisible();
  await expect(task(page).getByTestId("p12-words")).toHaveCount(0);
  const noBanner = () => expect(task(page).getByTestId("p12-banner")).toHaveCount(0);
  await runTask(page, {
    q4At16: async () => {
      await noBanner();
      await task(page).getByTestId("p12-skeleton-peek").click();
    },
    q4At31: noBanner,
    followAt21: async () => {
      await noBanner();
      await expect(task(page).getByTestId("p12-question-type")).toHaveCount(0);
    },
  });
  const tickAll = async () => {
    for (const id of ["both", "skeleton", "ontime", "difference", "pattern-5", "first-5", "pattern-6", "first-6"]) await page.getByTestId(`p12-tick-${id}`).check();
    await page.getByTestId("p12-tick-word-crowded").click();
    await page.getByTestId("p12-tick-word-spacious").click();
    await page.getByTestId("p12-selfcheck-confirm").click();
  };
  await tickAll();
  // 6.3: next to lesson 4's first whole answer.
  await expect(page.getByText("Mana natijangiz, 4-darsdagi birinchi to’liq javobingiz bilan yonma-yon:")).toBeVisible();
  const compare = page.getByTestId("p12-compare");
  await expect(compare.locator("thead th")).toHaveText(["", "4-dars", "Yakuniy sinov"]);
  await expect(compare.locator("tr", { hasText: "To’g’ri qolip" }).locator("td")).toHaveText(["1 / 2", "2 / 2"]);
  await expect(compare.locator("tr", { hasText: "Skeletga qaradingiz" }).locator("td")).toHaveText(["0 marta", "1 marta"]);
  await expect(page.getByTestId("p12-final-peeked")).toHaveText("Imtihonda bu tugma bo’lmaydi. Keyingi safar qaramasdan urinib ko’ring.");
  await expect(page.getByTestId("p12-row-ontime")).toHaveAttribute("data-ok", "true");
  await noHorizontalOverflow(page);
  await next(page);

  // 6.4: the look at the skeleton is not better than lesson 4, so no “better than lesson 4” claim; a retry instead.
  await onScreen(page, "p12-6-done");
  await expect(page.getByText("Part 1.2 darslari tugadi. Ammo ba’zi joylar sizga hali qiyinlik qiladi", { exact: false })).toBeVisible();
  await expect(page.locator('[data-tone="good"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Yana urinish" }).click();
  await onScreen(page, "p12-6-yakuniy");
  await expect(task(page)).toHaveAttribute("data-phase", "idle");
  await runTask(page);
  await tickAll();
  await expect(page.getByTestId("p12-final-peeked")).toHaveCount(0);
  await next(page);
  await onScreen(page, "p12-6-done");
  await expect(page.locator('[data-tone="good"]')).toContainText("✓ Tabriklayman! Part 1.2 darslari tugadi va natijangiz 4-darsdagidan yaxshiroq.");
  await expect(page.getByRole("link", { name: "To’liq baho olish: Part 1 mock" })).toHaveAttribute("href", "/practice/mock?mock=1");
  await expect(page.getByRole("link", { name: "Bosh sahifaga" })).toHaveAttribute("href", /^\/dashboard(\?|$)/);

  // ✕ goes to the Part 1.2 map: lessons 3–6 done (lesson 3 was reached at its end), lesson 0 is the one to do now.
  await page.getByTestId("lesson-exit").click();
  await expect(page).toHaveURL(/\/learn\?part=1\.2&mock=1$/);
  await expect(page.getByTestId("lessons-map")).toBeVisible();
  await expect(page.getByTestId("map-count")).toHaveText("4 / 8 tugallandi");
  // Lessons 0–2 are left (1 + 4 + 14 minutes); lesson 7 has no roadmap time and is not counted.
  await expect(page.getByTestId("map-time-left")).toHaveText("~15 daqiqa qoldi");
  const rows = page.getByRole("list", { name: "Part 1.2 darslari" }).locator("li");
  await expect(rows).toHaveCount(8);
  await expect(rows.locator(".truncate")).toHaveText(["Part 1.2 haqida", "Ikki sir", "Rasm skeleti", "Uchta savol turi", "To’liq 1.2", "Bepul AI sinov", "Imtihon kuni qoidalari", "Mashq va yakuniy sinov"]);
  await expect(rows.nth(4)).toContainText("4-dars · 5 daqiqa");
  expect(await rows.evaluateAll((els) => els.map((el) => el.getAttribute("data-state")))).toEqual(["current", "next", "next", "done", "done", "next", "done", "done"]);
  await noHorizontalOverflow(page);
  await page.getByTestId("map-part-1-2-lesson-5").click();
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-5");
});

test("1-day plan: lesson 0 is skipped (no ‹ back to it), and lesson 6 is only the final test", async ({ page }) => {
  await page.goto("/learn/part-1-2-lesson-0?mock=1&days=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-1");
  await expect(page).toHaveURL(/part-1-2-lesson-1\?days=1&mock=1$/);
  await expect(page.getByTestId("lesson-back")).toHaveAttribute("aria-label", "Orqaga"); // step 1: ‹ leads out

  await page.goto("/learn/part-1-2-lesson-6?mock=1&days=1");
  await onScreen(page, "p12-6-yakuniy");
  await expect(page.getByTestId("lesson-step")).toHaveText("Qadam 1/2");
  await expect(page.getByTestId("p12-pictures")).toHaveAttribute("data-pair", "G");

  // Any other plan sees lesson 0.
  await page.goto("/learn/part-1-2-lesson-0?mock=1&days=7");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-0");
});

test("Part 1.2 lesson 7 (owner switch off): opens with the intro, no price text, and is on the map after lesson 4", async ({ page }) => {
  await page.goto("/learn/part-1-2-lesson-7?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-2-lesson-7");
  await expect(page.getByText("Imtihondagidek 3 ta savol, ketma-ket. Skelet va qoliplarni eslang.")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/so’m|narx|to’lov/i);
  await page.goto("/learn?part=1.2&mock=1");
  await expect(page.locator("[data-step]").nth(5)).toHaveAttribute("data-step", "part-1-2-lesson-7");
});
