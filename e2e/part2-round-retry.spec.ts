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
const S = [
  "When I saw my result, I could not believe my eyes, because it was the score I had dreamed of.",
  "I was so happy that I could not sleep that night.",
  "Thanks to this result, I was accepted to Westminster.",
  "That is why this was the happiest day of my life.",
];
async function openRound2(page: Page) {
  await page.goto("/learn/part-2-lesson-4?mock=1");
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  await page.getByTestId("lesson-next").click();
  await page.getByTestId("detail-university").fill("Westminster");
  await page.getByTestId("lesson-next").click();
  await hear(page, END);
  await tryOnce(page, "round-say"); // round 1: the whole END read once (23 Dec)
  await expect(page.getByTestId("round-2")).toBeVisible();
}

test("lesson 4, round 2: said once; a said sentence is marked and opens in place (23 Dec)", async ({ page }) => {
  await openRound2(page);
  await expect(page.getByTestId("round-tries")).toHaveCount(0);
  const text = page.getByTestId("round-text");
  expect((await hiddenWords(page, 2)).length).toBeGreaterThan(0);
  await hear(page, S[0]);
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("key-count")).toHaveText("1/4 gap aytildi");
  const said = text.locator("[data-passed]");
  await expect(said).toHaveCount(1);
  expect(await said.first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  expect(await said.first().evaluate((el) => el.lastElementChild?.getAttribute("data-testid"))).toBe("sentence-said");
  await expect(said.first().locator("span.text-transparent")).toHaveCount(0);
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

test("round 3: said once, with the first letters of every word (own details too)", async ({ page }) => {
  await openRound2(page);
  await tryOnce(page, "round-say");
  await page.getByTestId("lesson-next").click();
  await expect(page.getByTestId("round-3")).toBeVisible();
  // "Westminster" is the student's own word: first letter shown, the rest invisible. Short words stay in full.
  const hidden = await page.getByTestId("round-text").locator("span.text-transparent").allTextContents();
  expect(hidden).toContain("estminster");
  expect(hidden).toContain("en"); // "When": the digraph "Wh" shows, "en" is hidden
  expect(hidden.some((h) => h === "was" || h === "my" || h === "I")).toBe(false); // 1–3 letter words are not hidden
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("round-next-try")).toHaveCount(0);
  await expect(page.getByTestId("lesson-next")).toBeVisible();
});


test("3 of 4 sentences open the next round; fewer give 'one more try' (other words hidden) + 'Davom etish' (item 16)", async ({ page }) => {
  await openRound2(page);
  const before = await hiddenWords(page, 2);
  await hear(page, `${S[0]} ${S[1]}`);
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("key-count")).toHaveText("2/4 gap aytildi");
  await expect(page.getByTestId("round-one-more")).toBeVisible(); // primary
  await expect(page.getByTestId("round-continue")).toBeVisible(); // secondary
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await page.getByTestId("round-one-more").click();
  await expect(page.getByTestId("round-tries")).toContainText("Urinish 2");
  await expect(page.getByTestId("round-text").locator("[data-passed]")).toHaveCount(0);
  const after = await hiddenWords(page, 2);
  expect(after.length).toBe(before.length);
  expect(after.join("|")).not.toBe(before.join("|"));
  await hear(page, `${S[0]} ${S[1]} ${S[2]}`);
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("round-one-more")).toHaveCount(0);
  await expect(page.getByTestId("lesson-next")).toBeVisible();
});

test("'Davom etish' moves on without a pass; the round-3 rule is the same", async ({ page }) => {
  await openRound2(page);
  await hear(page, S[0]);
  await tryOnce(page, "round-say");
  await page.getByTestId("round-continue").click();
  await page.getByTestId("lesson-next").click();
  await expect(page.getByTestId("round-3")).toBeVisible();
  await hear(page, `${S[0]} ${S[1]} ${S[2]}`); // 3 of 4: opens the next screen
  await tryOnce(page, "round-say");
  await expect(page.getByTestId("round-one-more")).toHaveCount(0);
  await expect(page.getByTestId("lesson-next")).toBeVisible();
});
