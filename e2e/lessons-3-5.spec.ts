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
/** Round 2 or 3: exactly three tries ("Hammasini aytdim", then "Keyingi urinish"); the third one ends the round. */
const sayRound = async (page: Page) => {
  for (let i = 0; i < 3; i++) {
    await say(page);
    if (i < 2) await page.getByTestId("round-next-try").click();
  }
};
/** What the answer covers (the header's second line). */
const timer = (page: Page) => page.getByTestId("timer-covered");

/** A hidden word of a round, drawn invisible (its real width kept) over an underline. */
const hiddenPart = (page: Page, round: number, text: string) =>
  page.getByTestId(`round-${round}`).locator("span.text-transparent").filter({ hasText: new RegExp(`^${text}$`) });
/** Every hidden word of a round, in reading order. */
const hiddenWords = (page: Page, round: number) => page.getByTestId(`round-${round}`).locator("span.text-transparent").allTextContents();

test("lessons 3a → 3b → 4 → 5: no warm-ups, details, rounds harder each time, flip drill, Q3 check, tracker and timer", async ({ page }) => {
  // 3a: no warm-up (it starts with the lesson itself), grade and hours (the button waits), the rounds.
  await open(page, "part-2-lesson-3a");
  await expect(page.getByTestId("warmup")).toHaveCount(0);
  await expect(page.getByText("Endi javobingizning eng muhim qismi — O’RTASI.", { exact: false })).toBeVisible();
  await expect(timer(page)).toContainText("15 soniya tayyor");
  await next(page);
  await expect(page.getByTestId("lesson-next")).toBeDisabled();
  await page.getByTestId("grade-9th").click();
  await expect(page.getByTestId("lesson-next")).toBeDisabled();
  await page.getByTestId("hours-2").click();
  await next(page);
  // The text is shown once: the highlighted round card is the card to read aloud from (no plain copy).
  await expect(page.getByTestId("round-text")).toContainText("Back in 9th grade, my teacher advised me to learn a foreign language.");
  await expect(page.getByTestId("round-text")).toHaveCount(1);
  await expect(page.getByTestId("chunk-card-middle1")).toHaveCount(0);
  await page.getByTestId("key-phrase").first().click();
  await expect(page.getByTestId("score-reason")).toBeVisible();
  // Round 1 of the MIDDLE is read three times (1/3 · 2/3 · 3/3).
  await expect(page.getByTestId("round-reads")).toContainText("O’qish 1/3");
  await say(page);
  await expect(page.getByTestId("round-reads")).toContainText("O’qish 2/3");
  await say(page);
  await say(page); // round 1 done: round 2 opens
  // Round 2: exactly three tries; each hides about a third of the words, a different set each time, all closed at the start.
  await expect(page.getByText("Zo’r, 1-bosqich tayyor! Endi ba’zi so’zlar yashirin. 3 marta aytasiz, har safar har xil so’zlar yashiriladi.")).toBeVisible();
  await expect(page.getByTestId("round-tries")).toContainText("Urinish 1/3");
  const tries: string[][] = [];
  for (let i = 0; i < 3; i++) {
    await expect(page.getByTestId("round-tries")).toContainText(`Urinish ${i + 1}/3`);
    tries.push(await hiddenWords(page, 2));
    if (i === 2) await page.getByTestId("round-peek").click(); // a peek no longer forces a repeat of the round
    await say(page);
    if (i < 2) {
      // The try is marked, then the next one starts with every word closed again.
      await expect(page.getByTestId("round-text").getByTestId("sentence-said")).toHaveCount(4);
      await page.getByTestId("round-next-try").click();
      await expect(page.getByTestId("round-text").getByTestId("sentence-said")).toHaveCount(0);
    }
  }
  expect(tries[0].length).toBeGreaterThan(0);
  expect(tries[1].length).toBe(tries[0].length); // the same number of words every try
  expect(tries[2].length).toBe(tries[0].length);
  expect(new Set(tries.map((t) => t.join("|"))).size).toBe(3); // a different set every try
  await expect(page.getByTestId("round-repeat")).toHaveCount(0);
  await expect(page.getByText("Ajoyib! Oxirgi bosqich qoldi: so’zlarning faqat bosh harflari qoladi.")).toBeVisible();
  await next(page);
  // Round 3: the first letters of every word, the student's own words too ("teacher" → "t" + hidden "eacher"); the
  // grade "9th" is a number and, like every number, stays in full.
  await expect(page.getByText("Oxirgi bosqich: faqat bosh harflar qoladi. Yana 3 marta bu bosqichni ham qilsangiz, struktura sizniki bo’ladi.")).toBeVisible();
  await expect(hiddenPart(page, 3, "eacher")).toHaveCount(2);
  await expect(hiddenPart(page, 3, "teacher")).toHaveCount(0);
  await expect(hiddenPart(page, 3, "9th")).toHaveCount(0);
  await expect(page.getByTestId("round-3").getByText("9th", { exact: false }).first()).toBeVisible();
  await sayRound(page); // round 3: three tries
  await next(page);
  await expect(timer(page)).toContainText("40 soniya tayyor");
  await expect(page.getByTestId("notebook-middle1")).toContainText("studied for 2 hours every day");

  // 3b: its own text, three rounds, then straight to the milestone (no join round).
  await open(page, "part-2-lesson-3b");
  await next(page);
  for (let i = 0; i < 3; i++) await say(page); // round 1, three reads
  await sayRound(page); // round 2
  await next(page);
  await sayRound(page); // round 3
  await next(page);
  await expect(page.getByText("Endi ikkala qismni birga, bir nafasda ayting.")).toHaveCount(0);
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-screen", "l3b-done");
  await expect(timer(page)).toContainText("1 daqiqa 10 soniya tayyor");
  await expect(page.getByTestId("notebook-middle")).toContainText("Back in 9th grade");

  // 4: no warm-up, university, END rounds, the flip drill on the failure card, the full answer.
  await open(page, "part-2-lesson-4");
  await expect(page.getByTestId("warmup")).toHaveCount(0);
  await next(page);
  await expect(page.getByTestId("lesson-next")).toBeDisabled();
  await page.getByTestId("detail-university").fill("Westminster");
  await next(page);
  await expect(page.getByTestId("round-text")).toContainText("accepted to Westminster");
  for (let i = 0; i < 3; i++) await say(page); // round 1, three reads (item 37)
  await sayRound(page); // round 2
  await next(page);
  await sayRound(page); // round 3
  await next(page);
  await expect(page.getByTestId("pinned-card")).toContainText("Trying and failing");
  await expect(page.getByTestId("flip-help")).toContainText("happiest day → worst day");
  // Each changing slot carries the same number as its row in "Yordam".
  await expect(page.getByTestId("round-text").getByTestId("slot-badge")).toHaveText(["1", "2", "3", "4", "5"]);
  await expect(page.getByTestId("flip-help").getByTestId("slot-badge")).toHaveCount(5);
  await say(page); // the flip drill moves on by itself
  await next(page);
  await expect(timer(page)).toContainText("1 daqiqa 30 soniya tayyor");
  await page.getByTestId("lesson-full-answer").click();
  const full = page.getByTestId("full-answer");
  await expect(full).toContainText("accepted to Westminster");
  await expect(full).toContainText("studied for 2 hours every day"); // lesson 3a's details came along
  await expect(full.getByText("Q1").first()).toBeVisible();
  await page.keyboard.press("Escape");

  // 5: no warm-up, the formula, the speaking check with ticks and a short time.
  await open(page, "part-2-lesson-5");
  await expect(page.getByTestId("warmup")).toHaveCount(0);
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
  await expect(timer(page)).toContainText("2 daqiqa tayyor");
  await expect(page.getByTestId("lesson-full-answer")).toBeVisible();
});

test("the lesson screens keep the app's design: grey page, no blob or tinted background", async ({ page }) => {
  await open(page, "part-2-lesson-3a");
  await expect(page.getByTestId("lesson-player")).toHaveClass(/bg-page/);
  await expect(page.locator(".lesson-breathe, .lesson-drift-a, .lesson-drift-b")).toHaveCount(0);
});

test("key phrases: no colour legend, a count header, a green fill and a 2px underline (item 26)", async ({ page }) => {
  await open(page, "part-2-lesson-3a");
  await next(page);
  await page.getByTestId("grade-9th").click();
  await page.getByTestId("hours-2").click();
  await next(page);
  const card = page.getByTestId("round-1");
  await expect(card.getByTestId("key-count")).toHaveText("4 ta kalit ibora");
  // The legend under the card is gone: nothing names the concept by its colour.
  await expect(card).not.toContainText("yashil");
  await expect(card).not.toContainText("ballni ko’taradi");
  const style = await card.getByTestId("key-phrase").first().evaluate((el) => {
    const c = getComputedStyle(el);
    return { line: c.textDecorationLine, width: c.textDecorationThickness, color: c.textDecorationColor, bg: c.backgroundColor };
  });
  expect(style.line).toBe("underline");
  expect(style.width).toBe("2px");
  expect(style.color).toBe("rgb(22, 163, 74)"); // #16A34A
  expect(style.bg).not.toBe("rgba(0, 0, 0, 0)");
});

test("item 36: the notebook card and the full answer have a copy button; the text starts with the part and card; a blocked clipboard selects the text", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/learn/part-2-lesson-2?mock=1&at=end");
  const card = page.getByTestId("notebook-start");
  await expect(card).toBeVisible();
  const btn = card.getByTestId("copy-button");
  await expect(btn).toHaveText("Nusxa olish");
  const box = await btn.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await btn.click();
  await expect(page.getByTestId("copy-toast")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.split("\n")[0]).toBe("BOSHI · A happy day");
  expect(copied.split("\n")[1]).toContain("I have had many happy days");
  await expect(page.getByTestId("copy-toast")).toHaveCount(0, { timeout: 4000 });
  // Blocked clipboard: the text gets selected and the toast says to copy by hand.
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("blocked")) }, configurable: true }));
  await btn.click();
  await expect(page.getByTestId("copy-toast")).toContainText("Matnni belgilab, nusxa oling");
  expect(await page.evaluate(() => window.getSelection()?.toString() ?? "")).toContain("I have had many happy days");
  await page.screenshot({ path: `${process.env.SHOT_DIR ?? "/tmp"}/copy-notebook.png` });
});
