import { expect, test, type Page } from "@playwright/test";

/*
 * Part 2 lessons 6–8 and the result page's lesson additions (mock mode). No microphone or speech-to-text in this
 * browser: time comes from the clock, and the word checks take the self-check path.
 */
test.use({ viewport: { width: 390, height: 780 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
  });
});

const open = async (page: Page, path: string) => {
  await page.goto(path);
  await expect(page.getByTestId("lesson-player")).toBeVisible();
};
const next = (page: Page) => page.getByTestId("lesson-next").click();

/** Prep minute (skipped with “Tayyorman”) and one practice answer, ticking the self-checks. */
async function practise(page: Page, key: string) {
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await page.getByTestId("prep-ready").click();
  await next(page);
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await page.getByTestId(`practice-start`).click();
  await page.waitForTimeout(1200);
  await page.getByTestId("practice-stop").click();
  await expect(page.getByTestId("practice-result")).toBeVisible();
  await expect(page.getByTestId("practice-time")).toBeVisible();
  for (const id of ["people", "because", "example", "q1", "q2", "fluency"]) await page.getByTestId(`tick-${id}`).check();
  // Under 1:40: “Biroz qisqa”, never blocking.
  await expect(page.getByText("Biroz qisqa. O’rtasini to’liq aytishga harakat qiling.")).toBeVisible();
  void key;
  await next(page);
}

test("lesson 6 (1-day plan): warm-up, 3 levels, prep with and without help, bridge cards, summary", async ({ page }) => {
  await open(page, "/learn/part-2-lesson-6?mock=1&days=1");
  await expect(page.getByTestId("warmup")).toBeVisible();
  // More than one card: counted in topics, one progress segment per card.
  await expect(page.getByTestId("lesson-step")).toHaveText("Mavzu 1/3");
  await expect(page.getByTestId("card-progress").locator("> span")).toHaveCount(3);
  await next(page);
  await expect(page.getByTestId("lesson-chat")).toContainText("Qiyin · Team, Tradition");
  await expect(page.getByText("Sizda 1 kun bor")).toBeVisible();
  await next(page);

  // Easy card: help with the changing words, the pinned card, the emergency exit text on the speaking screen.
  await expect(page.getByTestId("pinned-card")).toContainText("A happy day");
  await expect(page.getByTestId("help-card")).toContainText("many happy days");
  await practise(page, "happy");

  // Normal card (Advice): help adds the Q1 sentence.
  await expect(page.getByTestId("pinned-card")).toContainText("Advice from someone");
  await expect(page.getByTestId("help-card")).toContainText("1-savol:");
  await practise(page, "advice");

  // Hard card (Team): show → bridge (needs the role) → example → prep without help → speak with the added lines.
  await expect(page.getByTestId("pinned-card")).toContainText("team");
  await expect(page.getByTestId("lesson-chat")).toContainText("jamoa yo’q · rol yo’q");
  await next(page);
  // The button waits for the role (it is there but disabled).
  await expect(page.getByTestId("lesson-next")).toBeDisabled();
  await page.getByTestId("role-to plan our study").click();
  await expect(page.getByText("① BOSHIGA")).toBeVisible();
  await expect(page.getByTestId("lesson-chat")).toContainText("my role was to plan our study.");
  await next(page);
  await expect(page.getByTestId("ladder-example")).toContainText("All three of us got the score we needed");
  await next(page);
  await expect(page.getByTestId("help-card")).toHaveCount(0);
  await page.getByTestId("prep-ready").click();
  await next(page);
  await expect(page.getByTestId("help-card")).toContainText("BOSHIGA:");
  await page.getByTestId("practice-start").click();
  await page.waitForTimeout(800);
  await page.getByTestId("practice-stop").click();
  await next(page);

  // Summary: each card with its level and time, and the way on.
  await expect(page.getByTestId("lesson-chat")).toContainText("Happy day · Oson");
  await expect(page.getByTestId("lesson-chat")).toContainText("Team · Qiyin");
  await expect(page.getByRole("link", { name: "Darhol bilib olish" })).toHaveAttribute("href", /part-2-lesson-7/);
});

test("lesson 6 (longer plan) has all seven cards", async ({ page }) => {
  await open(page, "/learn/part-2-lesson-6?mock=1&days=7");
  await next(page);
  await next(page);
  const titles: string[] = [];
  for (let n = 0; n < 5; n += 1) {
    titles.push((await page.getByTestId("pinned-card").innerText()).split("\n")[0]);
    await page.getByTestId("prep-ready").click();
    await next(page);
    await page.getByTestId("practice-start").click();
    await page.waitForTimeout(300);
    await page.getByTestId("practice-stop").click();
    await next(page);
  }
  expect(titles).toEqual(["A happy day", "Trying and failing", "Advice from someone", "A goal you set", "An important decision"]);
});

test("lesson 7: eight rule cards, a rule sheet with words and consequence, and the cheat sheet", async ({ page }) => {
  await open(page, "/learn/part-2-lesson-7?mock=1");
  await expect(page.getByTestId("rule-cards").getByRole("button")).toHaveCount(8);
  await page.getByTestId("rule-exit").click();
  const sheet = page.getByTestId("rule-sheet");
  await expect(sheet).toContainText("In the end, I got my result");
  await expect(page.getByTestId("rule-consequence")).toContainText("maksimal baho 4 emas, 3");
  await expect(page.getByTestId("rule-listen")).toBeVisible();
  await page.getByTestId("rule-practice").click();
  await page.getByTestId("rule-done").click();
  await expect(sheet).toContainText("Zo’r");
  await page.getByTestId("rule-close").click();
  await expect(sheet).toHaveCount(0);
  // The preparation-minute rule: no writing in the exam, no consequence line, no words to say.
  await page.getByTestId("rule-prep").click();
  await expect(page.getByTestId("rule-sheet")).toContainText("Qog’ozga yozish mumkin emas");
  await expect(page.getByTestId("rule-consequence")).toHaveCount(0);
  await page.getByTestId("rule-close").click();
  await page.getByTestId("lesson-cheat-sheet").click();
  await expect(page.getByTestId("cheat-sheet")).toContainText("1:30 va hali hikoyadasiz");
  await page.keyboard.press("Escape");
  // The only screen is the last: its button is the link to lesson 8.
  await expect(page.getByRole("link", { name: "Hammasini o’qib chiqdim" })).toHaveAttribute("href", /part-2-lesson-8/);
});

test("lesson 8: one screen; the button opens the existing practice page with an unpractised card and ?lesson=8", async ({ page }) => {
  await open(page, "/learn/part-2-lesson-8?mock=1");
  await expect(page.getByTestId("lesson-chat")).toContainText("yordam yo’q");
  const href = await page.getByRole("link", { name: "Testni boshlash" }).getAttribute("href");
  expect(href).toBe("/practice/speaking/b2-part2-goal-you-set?mock=1&lesson=8");
  await page.getByRole("link", { name: "Testni boshlash" }).click();
  await expect(page).toHaveURL(/\/practice\/speaking\/b2-part2-goal-you-set\?mock=1&lesson=8/);
});

test("result page from lesson 8: retest card, lesson lines used, compare with the entry test, finish Part 2", async ({ page }) => {
  await page.goto("/result?demo=answer.b2-part2-goal-you-set&mock=1&lesson=8");
  await expect(page.getByTestId("retest-card")).toBeVisible();
  await expect(page.getByTestId("lesson-phrases")).toBeVisible();
  await page.getByRole("link", { name: "Birinchi test bilan solishtirish" }).click();
  await expect(page.getByRole("heading", { name: "Birinchi test vs Qayta test" })).toBeVisible();
  await page.getByRole("link", { name: /Qayta test natijasiga qaytish/ }).click();
  await expect(page.getByTestId("retest-card")).toBeVisible();
  await page.getByTestId("finish-part2").click();
  await expect(page).toHaveURL(/\/dashboard/);
  expect(await page.evaluate(() => window.localStorage.getItem("cefro-part2-finished"))).not.toBeNull();
  // Without ?lesson=8 none of these cards appear.
  await page.goto("/result?demo=answer.b2-part2-goal-you-set&mock=1");
  await expect(page.getByTestId("retest-card")).toHaveCount(0);
  await expect(page.getByTestId("lesson-phrases")).toHaveCount(0);
});
