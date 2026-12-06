import { expect, test, type Page } from "@playwright/test";

/*
 * Part 2 memorising rounds with a working speech check (a fake SpeechRecognition that "hears" what the test says):
 * a retry closes every word again (passed sentences do not stay open) and round 2 hides different words of the same key
 * phrases (plan items 27 and 34). The matching itself is covered by the unit tests.
 */
test.use({ viewport: { width: 390, height: 780 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__heard = "";
    class FakeRecognition {
      lang = "";
      continuous = false;
      interimResults = false;
      onresult: ((e: { results: Array<Array<{ transcript: string }>> }) => void) | null = null;
      onerror: ((e: { error?: string }) => void) | null = null;
      onend: (() => void) | null = null;
      start() {}
      stop() {
        this.onresult?.({ results: [[{ transcript: String(w.__heard) }]] });
        this.onend?.();
      }
    }
    w.SpeechRecognition = FakeRecognition;
  });
});

const hear = (page: Page, text: string) => page.evaluate((t) => ((window as unknown as { __heard: string }).__heard = t), text);
const hiddenWords = (page: Page, round: number) => page.getByTestId(`round-${round}`).locator("span.text-transparent").allTextContents();
/** One speaking try: "Aytish"/"O’qish", then "To’xtatish" (the fake hears what `hear` set). */
const tryOnce = async (page: Page, button: "round-say") => {
  await page.getByTestId(button).click();
  await page.getByTestId("round-stop").click();
};

const END =
  "When I saw my result, I could not believe my eyes, because it was the score I had dreamed of. I was so happy that I could not sleep that night. Thanks to this result, I was accepted to Westminster. That is why this was the happiest day of my life.";
async function openRound2(page: Page) {
  await page.goto("/learn/part-2-lesson-4?mock=1");
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  await page.getByTestId("lesson-next").click();
  await page.getByTestId("detail-university").fill("Westminster");
  await page.getByTestId("lesson-next").click();
  await hear(page, END);
  for (let i = 0; i < 3; i++) await tryOnce(page, "round-say"); // round 1: the whole END read three times (item 37)
  await expect(page.getByTestId("round-2")).toBeVisible();
}

test("lesson 4, round 2: exactly three tries, each hiding the same number of different words, all closed at the start (item 27)", async ({ page }) => {
  await openRound2(page);
  const text = page.getByTestId("round-text");
  const sets: string[][] = [];
  await expect(page.getByTestId("round-tries")).toContainText("Urinish 1/3");
  sets.push(await hiddenWords(page, 2));
  // Try 1 says only the first sentence: it is marked (✓ after it, no fill), its hidden words come back in place,
  // the header counts it, and the other sentences stay closed. The try still counts.
  await hear(page, "When I saw my result, I could not believe my eyes, because it was the score I had dreamed of.");
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("key-count")).toHaveText("1/4 gap aytildi");
  const said = text.locator("[data-passed]");
  await expect(said).toHaveCount(1);
  expect(await said.first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  expect(await said.first().evaluate((el) => el.lastElementChild?.getAttribute("data-testid"))).toBe("sentence-said");
  await expect(said.first().locator("span.text-transparent")).toHaveCount(0);
  await expect(page.getByTestId("round-say")).toHaveCount(0); // the next try comes first
  // Try 2: every word closes again (nothing stays marked or open) and other words are hidden, as many as before.
  await page.getByTestId("round-next-try").click();
  await expect(page.getByTestId("round-tries")).toContainText("Urinish 2/3");
  await expect(text.locator("[data-passed]")).toHaveCount(0);
  sets.push(await hiddenWords(page, 2));
  await hear(page, END);
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("key-count")).toHaveText("4/4 gap aytildi");
  await page.getByTestId("round-next-try").click();
  await expect(page.getByTestId("round-tries")).toContainText("Urinish 3/3");
  sets.push(await hiddenWords(page, 2));
  expect(sets[0].length).toBeGreaterThan(0);
  expect(sets.map((x) => x.length)).toEqual([sets[0].length, sets[0].length, sets[0].length]);
  expect(new Set(sets.map((x) => x.join("|"))).size).toBe(3);
  // The third try ends the round: round 3 follows (after its message), never a fourth try.
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("round-next-try")).toHaveCount(0);
  await expect(page.getByTestId("lesson-next")).toBeVisible();
});

test("the speech check counts the key phrases said and shows a missed word in neutral grey, never red (item 29)", async ({ page }) => {
  await page.goto("/learn/part-2-lesson-3a?mock=1");
  await page.getByTestId("lesson-next").click();
  await page.getByTestId("grade-9th").click();
  await page.getByTestId("hours-2").click();
  await page.getByTestId("lesson-next").click();
  await expect(page.getByTestId("key-count")).toHaveText("4 ta kalit ibora");
  // Everything but the last key phrase ("Although it was not easy") is said.
  await hear(
    page,
    "Back in 9th grade, my teacher advised me to learn a foreign language. At that time, I did not realise how important this advice was. If my teacher had not given me this advice, I would never have started learning English. I studied for 2 hours every day.",
  );
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("key-count")).toHaveText("Kalit iboralar: 3/4");
  const missed = page.getByTestId("round-text").locator('[data-heard="no"]');
  await expect(missed).toHaveText(["Although", "it", "was", "easy,"]);
  const colors = await missed.evaluateAll((els) => els.map((el) => getComputedStyle(el).color));
  const grey = await page.getByTestId("key-count").evaluate((el) => getComputedStyle(el).color);
  for (const c of colors) {
    expect(c).toBe(grey); // the same neutral grey as the header, not red
    const [r, g, b] = c.match(/\d+/g)!.map(Number);
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(40); // a grey, not a hue
  }
});

test("round 3: exactly three tries with the first letters of every word (own details too), all closed at the start of each", async ({ page }) => {
  await openRound2(page);
  for (let i = 0; i < 3; i++) {
    await hear(page, END);
    await tryOnce(page, "round-say");
    if (i < 2) await page.getByTestId("round-next-try").click();
  }
  await page.getByTestId("lesson-next").click();
  await expect(page.getByTestId("round-3")).toBeVisible();
  const text = page.getByTestId("round-text");
  const firstLetters = async () => (await text.locator("span.text-transparent").allTextContents()).join("|");
  await expect(page.getByTestId("round-tries")).toContainText("Urinish 1/3");
  // "Westminster" is the student's own word: first letter shown, the rest invisible. Short words stay in full.
  const hidden = await text.locator("span.text-transparent").allTextContents();
  expect(hidden).toContain("estminster");
  expect(hidden).toContain("en"); // "When": the digraph "Wh" shows, "en" is hidden
  expect(hidden.some((h) => h === "was" || h === "my" || h === "I")).toBe(false); // 1–3 letter words are not hidden
  const first = await firstLetters();
  for (let i = 0; i < 3; i++) {
    await expect(page.getByTestId("round-tries")).toContainText(`Urinish ${i + 1}/3`);
    expect(await firstLetters()).toBe(first); // round 3 hides the same letters on every try
    await hear(page, END);
    await tryOnce(page, "round-say");
    if (i < 2) {
      await expect(text.locator("[data-passed]")).toHaveCount(4);
      await page.getByTestId("round-next-try").click();
      await expect(text.locator("[data-passed]")).toHaveCount(0); // closed again
    }
  }
  await expect(page.getByTestId("round-next-try")).toHaveCount(0);
});

const S = [
  "When I saw my result, I could not believe my eyes, because it was the score I had dreamed of.",
  "I was so happy that I could not sleep that night.",
  "Thanks to this result, I was accepted to Westminster.",
  "That is why this was the happiest day of my life.",
];

test("after try 3 of round 2: 3 of 4 sentences open the next round; fewer give 'one more try' + 'Davom etish' (item 16)", async ({ page }) => {
  await openRound2(page);
  // Tries 1 and 2 always count and move on, however little was said.
  for (let i = 0; i < 2; i++) {
    await hear(page, S[0]);
    await tryOnce(page, "round-say");
    await expect(page.getByTestId("round-next-try")).toBeVisible();
    await expect(page.getByTestId("round-one-more")).toHaveCount(0);
    await page.getByTestId("round-next-try").click();
  }
  // Try 3 with 2 of 4 said: the round does not move on by itself.
  await hear(page, `${S[0]} ${S[1]}`);
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("key-count")).toHaveText("2/4 gap aytildi");
  await expect(page.getByTestId("round-one-more")).toBeVisible(); // primary
  await expect(page.getByTestId("round-continue")).toBeVisible(); // secondary
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await expect(page.getByTestId("round-next-try")).toHaveCount(0);
  // One more try: a fourth try, all closed again; with 3 of 4 said the next round opens.
  await page.getByTestId("round-one-more").click();
  await expect(page.getByTestId("round-tries")).toContainText("Urinish 4");
  await expect(page.getByTestId("round-text").locator("[data-passed]")).toHaveCount(0);
  await hear(page, `${S[0]} ${S[1]} ${S[2]}`);
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("round-one-more")).toHaveCount(0);
  await expect(page.getByTestId("lesson-next")).toBeVisible();
});

test("after try 3 'Davom etish' moves on without a pass; the round-3 rule is the same", async ({ page }) => {
  await openRound2(page);
  for (let i = 0; i < 2; i++) {
    await hear(page, END);
    await tryOnce(page, "round-say");
    await page.getByTestId("round-next-try").click();
  }
  await hear(page, S[0]);
  await tryOnce(page, "round-say");
  await page.getByTestId("round-continue").click();
  await expect(page.getByTestId("lesson-next")).toBeVisible();
  await page.getByTestId("lesson-next").click();
  await expect(page.getByTestId("round-3")).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await hear(page, END);
    await tryOnce(page, "round-say");
    await page.getByTestId("round-next-try").click();
  }
  await hear(page, `${S[0]} ${S[1]} ${S[2]}`); // 3 of 4: opens the next screen
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("round-one-more")).toHaveCount(0);
  await expect(page.getByTestId("lesson-next")).toBeVisible();
});
