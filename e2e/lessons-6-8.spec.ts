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
  await page.getByTestId("prep-start").click();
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

test("lesson 6 (1-day plan): no warm-up, 3 levels, prep with and without help, bridge cards, summary", async ({ page }) => {
  await open(page, "/learn/part-2-lesson-6?mock=1&days=1");
  await expect(page.getByTestId("warmup")).toHaveCount(0);
  // More than one card: counted in topics, one progress segment per card.
  await expect(page.getByTestId("lesson-step")).toHaveText("Mavzu 1/3");
  await expect(page.getByTestId("card-progress").locator("> span")).toHaveCount(3);
  await expect(page.getByTestId("lesson-chat")).toContainText("Qiyin · Team, Tradition");
  await expect(page.getByText("Sizda 1 kun bor")).toBeVisible();
  await next(page);

  // Easy card: help with the changing words, the pinned card, the emergency exit text on the speaking screen.
  await expect(page.getByTestId("pinned-card")).toContainText("A happy day");
  await expect(page.getByTestId("help-card")).toContainText("many happy days");
  await expect(page.getByTestId("help-card")).toContainText("TODO(Umid) U-18"); // item 40: the MIDDLE cue, here its key phrases
  await expect(page.getByTestId("help-card")).not.toContainText("teacher · realise");
  await practise(page, "happy");
  // The first whole answer's free checks are kept in this browser for lesson 8.
  const kept = async () => (JSON.parse((await page.evaluate(() => window.localStorage.getItem("cefro-lessons:demo"))) ?? "{}") as { lesson6?: { practised: string[]; first?: { card: string; q1: boolean } } }).lesson6;
  await expect.poll(async () => (await kept())?.first).toMatchObject({ card: "happy", q1: true });

  // Normal card (Advice): help adds the Q1 sentence.
  await expect(page.getByTestId("pinned-card")).toContainText("Advice from someone");
  await expect(page.getByTestId("help-card")).toContainText("1-savol:");
  await expect(page.getByTestId("help-card")).toContainText("teacher · realise · if"); // normal: one cue word per sentence
  await practise(page, "advice");

  // Hard card (Team): the student prepares and speaks before the ready-made bridge is shown.
  await expect(page.getByTestId("pinned-card")).toContainText("team");
  await expect(page.getByTestId("ladder-own")).toBeVisible();
  await next(page);
  await expect(page.getByTestId("ladder-example")).toHaveCount(0);
  await expect(page.getByTestId("help-card")).toHaveCount(0);
  await expect(page.getByTestId("middle-peek")).toBeVisible(); // hard: nothing by default, a counted "Ko’rish"
  await page.getByTestId("middle-peek").click();
  await expect(page.getByTestId("help-card")).toContainText("teacher · realise · if");
  await page.getByTestId("prep-start").click();
  await expect(page.getByTestId("bridge-map-peek")).toBeVisible();
  await page.getByTestId("prep-ready").click();
  await next(page);
  await expect(page.getByTestId("ladder-example")).toHaveCount(0);
  await page.getByTestId("practice-start").click();
  await page.waitForTimeout(800);
  await page.getByTestId("practice-stop").click();
  for (const id of ["people", "because", "example", "q1", "q2", "fluency"]) await page.getByTestId(`tick-${id}`).check();
  await expect(page.getByTestId("ladder-example")).toContainText("All three of us got the score we needed");
  await next(page);

  expect((await kept())?.practised).toEqual(["happy", "advice", "team"]);
  expect((await kept())?.first?.card).toBe("happy");

  // Summary: each card with its level and time, and the way on.
  await expect(page.getByTestId("lesson-chat")).toContainText("Happy day · Oson");
  await expect(page.getByTestId("lesson-chat")).toContainText("Team · Qiyin");
  await expect(page.getByRole("link", { name: "Darhol bilib olish" })).toHaveAttribute("href", /part-2-lesson-7/);
});

test("lesson 6 (longer plan) has all seven cards", async ({ page }) => {
  await open(page, "/learn/part-2-lesson-6?mock=1&days=7");
  await next(page);
  const titles: string[] = [];
  for (let n = 0; n < 5; n += 1) {
    titles.push((await page.getByTestId("pinned-card").innerText()).split("\n")[0]);
    await page.getByTestId("prep-start").click();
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

test("lesson 8 “Yakuniy sinov”: prep on tap, one exam-style answer, free checks only, home and the mock link", async ({ page }) => {
  // Nothing in the lesson may reach a scoring page or the AI.
  const scoring: string[] = [];
  page.on("request", (r) => {
    if (/\/api\/(attempts|speaking|evaluate)|\/practice\/speaking\//.test(r.url())) scoring.push(r.url());
  });
  await open(page, "/learn/part-2-lesson-8?mock=1");
  await expect(page.getByTestId("lesson-chat")).toContainText("1 daqiqa tayyorlanish, 2 daqiqa gapirish");
  // The card stays hidden until the tap; the preparation minute starts then.
  await expect(page.getByTestId("pinned-card")).toHaveCount(0);
  await next(page);
  await expect(page.getByTestId("pinned-card")).toContainText("A goal you set");
  await expect(page.getByTestId("prep")).toBeVisible();
  await expect(page.getByTestId("help-card")).toHaveCount(0);
  await page.getByTestId("prep-start").click();
  await page.getByTestId("prep-ready").click();
  await next(page);
  // Exam style: no help, one take, the self-check only for questions 1 and 2.
  await expect(page.getByTestId("help-card")).toHaveCount(0);
  await expect(page.getByTestId("lesson-next")).toHaveCount(0);
  await page.getByTestId("practice-start").click();
  await page.waitForTimeout(1200);
  await page.getByTestId("practice-stop").click();
  await expect(page.getByTestId("practice-result")).toBeVisible();
  await expect(page.getByTestId("tick-fluency")).toHaveCount(0);
  await expect(page.getByTestId("practice-retry")).toHaveCount(0);
  for (const id of ["people", "because", "q1"]) await page.getByTestId(`tick-${id}`).check();
  await next(page);
  // The result: no lesson 6 answer in this browser, so the final test's column alone, and the one line under it.
  const compare = page.getByTestId("final-compare");
  await expect(compare).toBeVisible();
  await expect(page.getByTestId("compare-before")).toHaveCount(0);
  await expect(page.getByTestId("compare-now")).toContainText("Yakuniy sinov");
  await expect(page.getByTestId("compare-now-people")).toHaveAttribute("data-ok", "yes");
  await expect(page.getByTestId("compare-now-example")).toHaveAttribute("data-ok", "no");
  await expect(page.getByTestId("compare-now-q1")).toHaveAttribute("data-ok", "yes");
  await expect(page.getByTestId("compare-now-q2")).toHaveAttribute("data-ok", "no");
  await expect(page.getByText("Bu tekshiruv javobingiz strukturasini ko’radi. Grammatika va lug’atingizni baholamaydi.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Bosh sahifaga" })).toHaveAttribute("href", /^\/dashboard/);
  await expect(page.getByRole("link", { name: "To’liq baho olish: Part 2 mock" })).toHaveAttribute("href", /^\/practice\/mock/);
  expect(scoring).toEqual([]);
});

test("lesson 8 picks a card not practised in lesson 6 and shows the first lesson 6 answer next to it", async ({ page }) => {
  await page.addInitScript(() => {
    const first = { card: "happy", at: 1, seconds: 95, q3: { people: true, because: false, example: true }, q1: true, q2: false };
    window.localStorage.setItem("cefro-lessons:demo", JSON.stringify({ done: {}, resume: {}, lesson6: { practised: ["happy", "advice", "goal"], first } }));
  });
  await open(page, "/learn/part-2-lesson-8?mock=1");
  await next(page);
  await expect(page.getByTestId("pinned-card")).toContainText("An important decision");
  await page.getByTestId("prep-start").click();
  await page.getByTestId("prep-ready").click();
  await next(page);
  await page.getByTestId("practice-start").click();
  await page.waitForTimeout(800);
  await page.getByTestId("practice-stop").click();
  await next(page);
  await expect(page.getByTestId("compare-before")).toContainText("6-dars");
  await expect(page.getByTestId("compare-before")).toContainText("Happy day");
  await expect(page.getByTestId("compare-now")).toContainText("Decision");
  await expect(page.getByTestId("compare-before-time")).toHaveText("1:35");
  await expect(page.getByTestId("compare-before-because")).toHaveAttribute("data-ok", "no");
  await expect(page.getByTestId("compare-before-q1")).toHaveAttribute("data-ok", "yes");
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
