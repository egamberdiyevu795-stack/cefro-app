import { expect, test, type Page } from "@playwright/test";

/*
 * Part 1.1 lessons 4–6 and the Part 1.1 map in mock mode, on a phone-sized screen, with no speech recognition (the
 * self-check fallback every lesson keeps). Timers start only on a tap; the clock is driven by the test. What the student
 * types lives in session storage only: the test puts lesson 3's facts there, as lesson 3 would have.
 */
test.use({ viewport: { width: 360, height: 800 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
    if (!window.sessionStorage.getItem("cefro-p11-facts")) window.sessionStorage.setItem("cefro-p11-facts", JSON.stringify({ city1: "Chirchiq", years: "six" }));
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = "nextjs-portal { display: none !important; }";
      document.head.append(style);
    });
  });
});

const next = (page: Page) => page.getByTestId("lesson-next").click();
const onScreen = (page: Page, id: string) => expect(page.getByTestId("lesson-player")).toHaveAttribute("data-screen", id);

/** 5 s of preparation, `speak` seconds of speaking, then stop. */
async function take(page: Page, speak = 3) {
  await page.getByTestId("p11-start").click();
  await page.clock.runFor(5_500);
  await expect(page.getByTestId("p11-take-stop")).toBeVisible();
  await page.clock.runFor(speak * 1000);
  await page.getByTestId("p11-take-stop").click();
}
/** The self-check rows (the browser cannot listen): tick both, or neither. */
async function selfCheck(page: Page, first = true, strong = true) {
  if (first) await page.getByTestId("p11-tick-first").check();
  // The free test (3-dars, 29 Dec) checks Sabab and Misol instead of a strong structure.
  const simple = (await page.getByTestId("p11-tick-reason").count()) > 0;
  if (strong && simple) {
    await page.getByTestId("p11-tick-reason").check();
    await page.getByTestId("p11-tick-example").check();
  } else if (strong) await page.getByTestId("p11-tick-strong").check();
  await page.getByTestId("p11-selfcheck-confirm").click();
  await expect(page.getByTestId("p11-result")).toBeVisible();
}

/** One question of lesson 4: build, (the very first one: say with the text), say with first letters. */
async function question(page: Page, n: number) {
  await expect(page.getByTestId("p11-build4")).toHaveAttribute("data-phase", "build");
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await expect(page.getByTestId("p11-built-ok")).toBeDisabled();
  await page.getByTestId("p11-use-example").click();
  await page.getByTestId("p11-built-ok").click();
  await expect(page.getByTestId("p11-built")).toBeVisible();
  await next(page);
  await expect(page.getByTestId("p11-answer-text")).toBeVisible();
  if (n === 1) {
    await take(page);
    await selfCheck(page);
    await next(page);
  }
  // Round 2: the strong structures show only their first letters
  await expect(page.getByTestId("p11-answer-text").locator("strong").first()).toContainText("…");
  await take(page);
  await selfCheck(page);
  await next(page);
}

/** The hidden round: five questions, only the question shows. */
async function hidden(page: Page, opts: { peekOnce?: boolean } = {}) {
  let first = true;
  for (let i = 0; i < 12; i++) {
    if ((await page.getByTestId("p11-hidden").getAttribute("data-phase")) === "summary") break;
    await expect(page.getByTestId("p11-answer-text")).toHaveCount(0);
    if (opts.peekOnce && first) {
      await page.getByTestId("p11-peek").click();
      await expect(page.getByTestId("p11-peek-card")).toBeVisible();
      await page.clock.runFor(5_100);
      await expect(page.getByTestId("p11-peek-card")).toHaveCount(0);
    }
    first = false;
    await take(page);
    await selfCheck(page);
    await page.getByTestId("p11-hidden-next").click();
  }
  await expect(page.getByTestId("p11-hidden")).toHaveAttribute("data-phase", "summary");
}

test("Part 1.1 lesson 4: build, say twice and a hidden round for each part; honest ends; stop point; the answers sheet", async ({ page }) => {
  test.setTimeout(300_000);
  await page.clock.install();
  await page.goto("/learn/part-1-1-lesson-3?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-1-lesson-3");

  await page.goto("/learn/part-1-1-lesson-4?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-1-lesson-4a"); // an old link opens the first half
  await expect(page.getByText("Bu tayyor javob emas.", { exact: false })).toBeVisible();
  await next(page);

  // Question 1: lesson 3's facts fill the matching inputs; the header counts five questions in this part
  await expect(page.getByTestId("lesson-step")).toHaveText("Savol 1/5");
  await expect(page.getByText("Bu savolga javobingiz uchun kerak:", { exact: false })).toBeVisible();
  await expect(page.getByTestId("p11-slot-tashkent")).toHaveValue("Chirchiq");
  await expect(page.getByTestId("p11-slot-ten")).toHaveValue("six");
  await page.getByTestId("p11-pick-1-3").click(); // swap the first sentence
  await expect(page.getByTestId("p11-slot-seven")).toBeVisible();
  await expect(page.getByTestId("p11-slot-ten")).toHaveCount(0);
  await page.getByTestId("p11-pick-1-1").click();
  await question(page, 1);
  for (const [i, n] of [2, 3, 4, 8].entries()) {
    await expect(page.getByTestId("lesson-step")).toHaveText(`Savol ${i + 2}/5`);
    await question(page, n);
  }
  await onScreen(page, "p11-4-h1");
  await expect(page.getByText("Endi 5 ta savol aralash tartibda", { exact: false })).toBeVisible();

  // A peek is counted: the question comes back once at the end, and there is no congratulation
  await hidden(page, { peekOnce: true });
  await expect(page.getByText("Yordamga qaradingiz: 1 marta")).toBeVisible();
  await next(page);
  await onScreen(page, "p11-4-d1");
  await expect(page.getByText("✓ 1-qism tayyor!")).toHaveCount(0);
  await expect(page.getByText("1-qism tugadi. “!” belgili savollarni yana bir marta takrorlang", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "Keyinroq davom etaman" })).toHaveAttribute("href", /^\/dashboard(\?|$)/);
  await page.getByTestId("lesson-my-answers").click();
  await expect(page.getByTestId("my-answers-sheet")).toBeVisible();
  await expect(page.getByTestId("my-answer-1")).toHaveAttribute("data-built", "true");
  await expect(page.getByTestId("my-answer-1")).toContainText("Chirchiq");
  await expect(page.getByTestId("my-answer-5")).toContainText("Hali tayyor emas.");
  await page.getByRole("button", { name: "Yopish" }).click();
  await page.getByTestId("lesson-retry").click();
  await onScreen(page, "p11-4-h1");
  // P1.1-B5: the mixed round has its own counter, so the header carries none that disagrees ("Savol 5/5" with a full bar).
  await expect(page.getByTestId("lesson-step")).toHaveClass(/sr-only/);
  await expect(page.getByTestId("card-progress")).toHaveCount(0);
  await hidden(page);
  await expect(page.getByText("Ko’rdingiz")).toHaveCount(0);
  await next(page);
  await expect(page.getByText("✓ 1-qism tayyor! Uy, shahar va o’qituvchi haqidagi savollarga o’z javoblaringiz bor.")).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveCount(0);
  await expect(page.getByText("Keyingi qismda: kundalik hayot va sevimli ovqat.")).toBeVisible();
  await page.getByRole("link", { name: "2-qism" }).click();
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-1-lesson-4b");

  // The next day (a new tab: nothing in session storage): the student's own words are still there.
  await page.evaluate(() => window.sessionStorage.setItem("cefro-p11-facts", "{}"));
  await page.reload();
  await page.getByTestId("lesson-player").waitFor();

  // Part 2: questions 5, 6, 7, 10, 9; the header starts again at 1/5
  for (const [i, n] of [5, 6, 7, 10, 9].entries()) {
    await expect(page.getByTestId("lesson-step")).toHaveText(`Savol ${i + 1}/5`);
    await question(page, n);
  }
  await hidden(page);
  await next(page);
  await onScreen(page, "p11-4-done");
  await expect(page.getByText("✓ Tabriklayman! Eng ko’p so’raladigan 10 ta savolga o’z javoblaringiz tayyor.")).toBeVisible();
  await expect(page.getByText("buni 7-darsda mashq qilamiz.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "6-darsga o’tish" })).toHaveAttribute("href", /\/learn\/part-1-1-lesson-5/);
  await expect(page.getByRole("link", { name: "Keyinroq davom etaman" })).toHaveAttribute("href", /^\/dashboard(\?|$)/);
  await page.getByTestId("lesson-my-answers").click();
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) await expect(page.getByTestId(`my-answer-${n}`)).toHaveAttribute("data-built", "true");
  await expect(page.getByTestId("my-answer-1")).toContainText("Chirchiq"); // not the sample person's Tashkent
});

test("Part 1.1 lesson 5: eight rule cards, each opens its sheet; also on the cheat sheet", async ({ page }) => {
  await page.goto("/learn/part-1-1-lesson-5?mock=1");
  await expect(page.getByText("Part 1.1 da har bir holatda nima qilishni", { exact: false })).toBeVisible();
  await expect(page.getByTestId("rule-cards").locator("li")).toHaveCount(8);
  await page.getByTestId("rule-similar").click();
  await expect(page.getByTestId("rule-fix")).toContainText("Tayyor javobni savolga moslang");
  await expect(page.getByTestId("rule-words")).toContainText("What I like most about my hometown is…");
  await expect(page.getByTestId("rule-consequence")).toContainText("Savolga mos kelmaydigan yodlangan javob = savolga javob yo’q");
  await expect(page.getByTestId("rule-example")).toContainText("What do you like about your hometown?");
  await expect(page.getByTestId("rule-listen")).toHaveText("Misolni tinglash");
  await page.getByTestId("rule-practice").click();
  await page.getByTestId("rule-done").click();
  await expect(page.getByTestId("rule-result")).toBeVisible();
  await page.getByTestId("rule-close").click();
  await page.getByTestId("rule-unclear").click();
  await expect(page.getByTestId("rule-words")).toHaveCount(0);
  await expect(page.getByTestId("rule-consequence")).toHaveText("Jimlik = javob yo’q");
  await page.getByTestId("rule-close").click();
  await page.getByTestId("lesson-cheat-sheet").click();
  await expect(page.getByTestId("cheat-sheet")).toContainText("0:20 va hali gapiryapsiz");
  await expect(page.getByTestId("cheat-sheet")).toContainText("Well, to be honest, I…");
  await page.getByTestId("cheat-my-answers").click();
  await expect(page.getByTestId("my-answers-sheet")).toBeVisible();
  await page.getByRole("button", { name: "Yopish" }).last().click(); // the answers sheet sits over the cheat sheet
  await page.getByRole("button", { name: "Yopish" }).click();
  await next(page);
  await expect(page.getByText("✓ Endi har qanday holatda nima qilishni bilasiz.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "7-darsga o’tish" })).toHaveAttribute("href", /\/learn\/part-1-1-lesson-6/);
});

/** One set of three questions. */
async function set(page: Page, setNo: 1 | 2 | 3, opts: { first?: boolean; strong?: boolean; formula?: boolean } = {}) {
  const banner = page.getByText("0:20 → Tugating");
  for (let i = 1; i <= 3; i++) {
    await expect(page.getByTestId("p11-set")).toHaveAttribute("data-index", String(i));
    if (setNo === 1) await expect(page.getByTestId("p11-peek")).toHaveText("Ko’rish");
    else await expect(page.getByTestId("p11-peek")).toHaveCount(0);
    if (setNo === 1) await expect(page.getByTestId("p11-formula")).toHaveCount(0);
    else await expect(page.getByTestId("p11-formula")).toBeVisible();
    if (i === 1 && opts.formula) {
      await page.getByTestId("p11-formula").click();
      await expect(page.getByTestId("p11-formula-card")).toContainText("Javob → Sabab → Misol");
    }
    await page.getByTestId("p11-start").click();
    await page.clock.runFor(5_500);
    if (i === 1) {
      await page.clock.runFor(20_500);
      if (setNo === 3) await expect(banner).toHaveCount(0);
      else await expect(banner).toBeVisible();
      await page.getByTestId("p11-take-stop").click();
    } else {
      await page.clock.runFor(3_000);
      await page.getByTestId("p11-take-stop").click();
    }
    await selfCheck(page, opts.first ?? true, opts.strong ?? true);
    await page.getByTestId("p11-set-next").click();
  }
  await expect(page.getByTestId("p11-set")).toHaveAttribute("data-phase", "summary");
}

test("Part 1.1 lesson 6: two practice sets with less help each time, the final test, an honest result", async ({ page }) => {
  test.setTimeout(300_000);
  await page.clock.install();
  await page.goto("/learn/part-1-1-lesson-6?mock=1");
  await expect(page.getByText("3 · Yakuniy sinov — imtihondagidek tasodifiy savollar")).toBeVisible();
  await next(page);

  // 1 · Oson: the student's own questions, Ko’rish, the banner
  await expect(page.getByTestId("lesson-step")).toHaveText("Mavzu 1/3");
  await expect(page.getByText("Tell me about your hometown.")).toBeVisible();
  await set(page, 1);
  await expect(page.getByTestId("p11-set-note")).toHaveText("✓ 1/3 tayyor");
  await expect(page.getByRole("link", { name: "Keyinroq davom etaman" })).toHaveAttribute("href", /^\/dashboard(\?|$)/);
  await next(page);

  // 2 · O’rtacha: two new questions, the formula and the structures one tap away
  await expect(page.getByTestId("lesson-step")).toHaveText("Mavzu 2/3");
  await expect(page.getByText("Tell me about your neighbourhood.")).toBeVisible();
  await set(page, 2, { formula: true });
  await expect(page.getByText("Yordamga qaradingiz: 1 marta")).toBeVisible();
  await expect(page.getByTestId("p11-set-note")).toHaveText("✓ 2/3 tayyor");
  await next(page);

  // 3 · Yakuniy sinov: no banners; looking at the help is counted and said
  await expect(page.getByTestId("lesson-step")).toHaveText("Mavzu 3/3");
  await expect(page.getByText("Endi yakuniy sinov.", { exact: false })).toBeVisible();
  await set(page, 3, { first: false, strong: false, formula: true });
  await expect(page.getByTestId("p11-set-help-note")).toHaveText("Imtihonda «Formula» tugmasi bo’lmaydi. Keyingi safar unga qaramasdan urinib ko’ring.");
  await next(page);

  // 6.3: the result next to lesson 2 (not done here: only the final column), the hints for the "!" rows
  await onScreen(page, "p11-6-result");
  await expect(page.getByText("Mana natijangiz, 2-darsdagi birinchi javobingiz bilan yonma-yon:")).toBeVisible();
  await expect(page.getByTestId("p11-compare").getByRole("columnheader", { name: "2-dars" })).toHaveCount(0);
  await expect(page.getByTestId("p11-compare-Birinchi gapda javob")).toContainText("0 / 3");
  await expect(page.getByTestId("p11-compare-Kuchli tuzilmalar")).toContainText("ta");
  await expect(page.getByTestId("p11-compare-Yordamga qaradingiz")).toContainText("1 marta");
  await expect(page.getByText("Birinchi gapda javob yo’q")).toBeVisible();
  await expect(page.getByTestId("p11-compare-note")).toHaveText("Bu tekshiruv javobingiz tuzilishini ko’radi. Grammatika va lug’atingizni baholamaydi.");
  await expect(page.getByTestId("lesson-retry")).toHaveText("Qayta urinish");
  await next(page);

  // 6.4: not passed → no congratulation, a grey "Yana urinish" back to the final test
  await onScreen(page, "p11-6-done");
  await expect(page.getByText("✓ Tabriklayman!")).toHaveCount(0);
  await expect(page.getByText("Part 1.1 darslari tugadi. Ba’zi joylar hali qiyin", { exact: false })).toBeVisible();
  await page.getByTestId("lesson-retry").click();
  await onScreen(page, "p11-6-final");
  await set(page, 3);
  await next(page);
  await expect(page.getByTestId("p11-compare-Birinchi gapda javob")).toContainText("3 / 3");
  await expect(page.getByText("Birinchi gapda javob yo’q")).toHaveCount(0);
  await next(page);
  await expect(page.getByText("✓ Tabriklayman! Part 1.1 darslari tugadi.")).toBeVisible();
  await expect(page.getByText("Endi sizda Part 1.1 uchun to’liq usul bor", { exact: false })).toBeVisible();
  // v2 (28 Dec): the last Part 1.1 lesson; Home until Umid names the button to Part 1.2.
  await expect(page.getByRole("link", { name: "Bosh sahifaga" })).toHaveAttribute("href", /^\/dashboard(\?|$)/);
  await expect(page.getByRole("link", { name: "To’liq baho olish: Part 1 mock" })).toHaveAttribute("href", /\/practice\/mock/);
});

test("Part 1.1 lesson 6 on a 1-day plan: only the final test", async ({ page }) => {
  await page.goto("/learn/part-1-1-lesson-6?mock=1&days=1");
  await onScreen(page, "p11-6-final");
  await expect(page.getByText("Endi yakuniy sinov.", { exact: false })).toBeVisible();
});

test("the Part 1.1 map: lessons 0–7, the answers sheet; the Darslar tab links to it", async ({ page }) => {
  await page.goto("/learn?part=1.1&mock=1");
  await expect(page.getByTestId("lessons-map")).toContainText("Part 1.1");
  await expect(page.locator("[data-step]")).toHaveCount(9);
  await expect(page.locator("[data-step]").first()).toHaveAttribute("data-step", "part-1-1-lesson-0");
  await expect(page.locator("[data-step]").last()).toHaveAttribute("data-step", "part-1-1-lesson-6");
  await expect(page.locator("[data-step]").nth(3)).toHaveAttribute("data-step", "part-1-1-lesson-7");
  await expect(page.locator('[data-step="part-1-1-lesson-0"]')).toHaveAttribute("data-state", "current");
  await expect(page.locator('[data-step="part-1-1-lesson-6"]')).toContainText("Mashq va yakuniy sinov");
  await page.getByTestId("map-my-answers").click();
  await expect(page.getByTestId("my-answers-sheet").locator("li")).toHaveCount(10);
  await expect(page.getByTestId("my-answer-4")).toContainText("Hali tayyor emas.");
  await page.getByRole("button", { name: "Yopish" }).click();
  await page.getByTestId("map-part-1-1-lesson-0").click();
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-1-1-lesson-0");
  // A lesson's ✕ comes back to the Part 1.1 map
  await page.getByTestId("lesson-exit").click();
  await expect(page).toHaveURL(/part=1\.1/);

  // Part 1 is one row in the Darslar tab; it opens a page with both halves, each linking to its map. Lesson 0 (one screen
  // since v2, 28 Dec) counts as done once opened above.
  await page.goto("/lessons?mock=1");
  await expect(page.getByTestId("course-part1")).toContainText("Part 1");
  await expect(page.getByTestId("course-part1").getByTestId("part1-progress")).toHaveText("1 / 17 tugallandi · ~1 soat 25 daqiqa qoldi");
  await expect(page.getByTestId("course-part1").getByTestId("part11-lessons-link")).toHaveCount(0);
  await page.getByTestId("part1-lessons-link").click();
  await expect(page).toHaveURL(/\/learn\?part=1&mock=1$/);
  await expect(page.getByTestId("part11-progress")).toHaveText("1 / 9 tugallandi · ~40 daqiqa qoldi");
  await expect(page.getByTestId("part12-progress")).toHaveText("0 / 8 tugallandi · ~40 daqiqa qoldi");
  await expect(page.getByTestId("part1-back")).toHaveAttribute("href", "/lessons?mock=1");
  await expect(page.getByTestId("part11-lessons-link")).toHaveAttribute("href", "/learn?part=1.1&mock=1");
  await expect(page.getByTestId("part12-lessons-link")).toHaveAttribute("href", "/learn?part=1.2&mock=1");
  await page.getByTestId("part11-lessons-link").click();
  await expect(page.getByTestId("lessons-map")).toContainText("Part 1.1");
});

test("Part 1.1 lesson 7 (owner switch off): the free self-check, then a note that the AI score is not open yet; no price text", async ({ page }) => {
  test.setTimeout(120_000);
  await page.clock.install();
  await page.goto("/learn/part-1-1-lesson-7?mock=1");
  await expect(page.getByText("Bitta to’plam, imtihondagidek 3 ta savol, ketma-ket.")).toBeVisible();
  await next(page);
  await onScreen(page, "p11-7-self");
  await set(page, 3);
  await next(page);
  await onScreen(page, "p11-7-done");
  await expect(page.getByText("AI bilan baholash hozircha ochiq emas.")).toBeVisible();
  // v2 (28 Dec): the test comes after lesson 2, so it leads on to the structures.
  await expect(page.getByRole("link", { name: "4-darsga o’tish" })).toHaveAttribute("href", /\/learn\/part-1-1-lesson-3/);
  await expect(page.locator("body")).not.toContainText(/so’m|narx|to’lov/i);
});
