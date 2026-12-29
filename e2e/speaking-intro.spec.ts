import { expect, test, type Page } from "@playwright/test";

/*
 * "Speakingga tanishtiruv" (spec 11 Dec): a new account sees the welcome screen right after sign-up, starts it from there, answers the question, picks Part 2,
 * and Home's lessons card then shows the next Part 2 lesson. A lesson left halfway shows "Davom etish" on Home and reopens
 * on the screen where it was left. Phone size.
 */
test.use({ viewport: { width: 390, height: 780 }, reducedMotion: "reduce" });

const PASSWORD = "correct-horse-battery";
const run = Date.now();
const next = (page: Page) => page.getByTestId("lesson-next").click();
const screen = (page: Page) => page.getByTestId("lesson-player");

test("new student: sign-up → intro → question → picks Part 2 → Home shows the next Part 2 lesson; Continue reopens a half-done lesson", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.91.${run % 250}.9` });
  await page.goto("/register");
  await page.getByLabel("Email").fill(`intro-${run}@example.com`);
  await page.getByLabel("Parol").fill(PASSWORD);
  await page.getByRole("button", { name: "Hisob ochish" }).click();

  // The welcome screen first (no name yet on an email account), then the student starts the first lesson.
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Xush kelibsiz! ✅");
  await expect(page.getByTestId("welcome-preview")).toBeVisible();
  await page.getByRole("link", { name: "Boshlash" }).click();
  // The first lesson; no skip link under the button, the ✕ leads Home.
  await expect(page).toHaveURL(/\/learn\/speaking-intro$/);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-1");
  await expect(page.getByText("Bu darslar ingliz tili kamida B1 darajada", { exact: false })).toBeVisible();
  await expect(page.getByTestId("lesson-leave")).toHaveCount(0);

  // Home before finishing: the lessons card says this is the first lesson (in progress now: "Davom etish").
  await next(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-6");

  // Screen 2 (24 Dec; it was screen 5): answer choices with a hint (gone after the pick); a wrong pick shows the reply, and the black button moves on.
  await expect(page.getByTestId("choice-hint-si-6-easiest")).toHaveText("Javobni tanlang 👇");
  await expect(page.getByTestId("option-radio-p2")).toBeVisible();
  await page.getByTestId("option-si-6-easiest-p2").click();
  await expect(page.getByTestId("choice-hint-si-6-easiest")).toHaveCount(0);
  await expect(page.getByText(/^Aslida Part 1\.1 dan ball olish osonroq/)).toBeVisible();
  for (const id of ["si-1b", "si-2", "si-4", "si-7"]) {
    await next(page);
    await expect(screen(page)).toHaveAttribute("data-screen", id);
    await expect(page.getByText("Bu partga **5 ball**")).toHaveCount(0); // bold, not raw markdown
  }

  // Leave halfway: Home shows "Davom etish", which reopens screen 7.
  await page.goto("/dashboard");
  const card = page.getByTestId("lessons-card");
  await expect(card).toHaveAttribute("data-lesson", "continue");
  await expect(card).toContainText("Speakingga tanishtiruv");
  await card.getByRole("link", { name: "Davom etish" }).click();
  await expect(page).toHaveURL(/\/learn\/speaking-intro$/);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-7");

  // "Aqlli reja" (27 Dec): 54 with one point to spare; each step changes the score at once, and the plan is kept.
  await expect(page.getByTestId("plan-score")).toHaveText("54");
  await expect(page.getByTestId("plan-spare")).toHaveText("zaxira 1 ball");
  await expect(page.getByRole("button", { name: "Part 1.1: 1 ball ko’p" })).toBeDisabled();
  await page.getByRole("button", { name: "Part 3: 1 ball kam" }).click();
  await expect(page.getByTestId("plan-score")).toHaveText("51");
  await expect(page.getByTestId("plan-spare")).toHaveText("B2 chegarasida");
  await page.getByRole("button", { name: "Part 3: 1 ball kam" }).click();
  await expect(page.getByTestId("plan-total")).toContainText("49/ 75 · B1");
  await expect(page.getByTestId("plan-spare")).toHaveText("B2 ga yana 1 ball");
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Part 3: 1 ball ko’p" }).click();
  await expect(page.getByTestId("plan-total")).toContainText("jami 16 / 21 ball");
  await expect(page.getByTestId("lesson-next")).toHaveText("Shu rejani tanlayman");
  await next(page);
  await expect.poll(async () => (await (await page.request.get("/api/account/lesson-progress")).json()).plan?.points).toBe("5-4-3-4");
  await page.getByTestId("lesson-back").click();
  await expect(page.getByTestId("plan-points-3")).toHaveText("4");
  await next(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-8");
  await expect(page.getByText(/Har bir partning oxirgi darsida/)).toBeVisible();
  await next(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-9");

  // The day's goal (27 Dec): this is the first of today's 3 lessons.
  await expect(page.getByTestId("daily-goal")).toHaveAttribute("data-count", "1");
  await expect(page.getByTestId("daily-goal")).toContainText("Yana 2 ta dars qoldi.");

  // Screen 9 (14 Dec): only the part; the button waits for it, a pick can be changed, and it opens Home.
  await expect(page.getByTestId("lesson-next")).toBeDisabled();
  await expect(page.getByTestId("exam-date-input")).toHaveCount(0);
  await page.getByTestId("option-si-9-part-1.1").click();
  await page.getByTestId("option-si-9-part-2").click();
  await expect(page.getByTestId("option-si-9-part-2")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("option-si-9-part-1.1")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("lesson-next")).toHaveText("Davom etish");
  await next(page);
  // Home first: the chosen part's card, its one black button to Part 2 lesson 0, and the countdown card right under it.
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("next-step-card")).toHaveAttribute("data-part", "2");
  await expect(page.getByTestId("next-step-start").getByRole("link")).toHaveAttribute("href", "/learn/part-2-lesson-0");
  // One card for the next lesson, not two (26 Dec): "Darslar" gives its place to it.
  await expect(card).toHaveCount(0);
  // The date is asked on the countdown card in place, not in the pop-up, while the next-step card shows.
  await expect(page.getByText("Imtihoningiz qachon?")).toBeVisible();
  await expect(page.getByTestId("exam-date-prompt")).toHaveCount(0);

  // Darslar: the intro row is open and done.
  await page.goto("/lessons");
  await expect(page.getByTestId("intro-progress")).toContainText("1 / 1 tugallandi");

});

test("a visitor with no account does the intro first, signs up after picking a part, and lands on Home with that part first", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.92.${run % 250}.9` });
  await page.goto("/");
  await page.getByRole("link", { name: "Bepul boshlash" }).first().click();
  // One question first (29 Dec), then the lesson.
  await expect(page).toHaveURL(/\/start$/);
  await page.getByTestId("start-lt1m").click();
  await expect(page).toHaveURL(/\/learn\/speaking-intro$/);
  // ✕ on the first screen is never a dead end: Home, whose card still offers this lesson.
  await page.getByTestId("lesson-exit").click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/learn/speaking-intro");
  await expect(screen(page)).toHaveAttribute("data-screen", "si-1");
  await next(page); // the question is the second screen (24 Dec)
  await page.getByTestId("option-si-6-easiest-p11").click();
  await expect(page.getByText(/^To‘ppa-to‘g‘ri/)).toBeVisible();
  for (let i = 0; i < 6; i++) await next(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-9");
  await page.getByTestId("option-si-9-part-1.2").click();
  await next(page);
  await expect(page).toHaveURL(/\/register\?next=%2Fdashboard$/);
  await page.getByLabel("Email").fill(`visitor-${run}@example.com`);
  await page.getByLabel("Parol").fill(PASSWORD);
  await page.getByRole("button", { name: "Hisob ochish" }).click();
  // The pick and the finished intro joined the new account: Home opens with Part 1.2 first.
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("next-step-card")).toHaveAttribute("data-part", "1.2");
  // The welcome screen is only for a student who has not started: this one is sent on to their lesson.
  await page.goto("/welcome");
  await expect(page).toHaveURL(/\/learn\/(part-1-2-lesson-0|intro\?next=%2Flearn%2Fpart-1-2-lesson-0)$/);
});

test("a visitor may answer Keyinroq after the intro: Home with the part and the exam answer kept, and lesson 0 of the part opens without an account", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.94.${run % 250}.9` });
  await page.goto("/start");
  await page.getByTestId("start-lt1m").click();
  await expect(screen(page)).toHaveAttribute("data-screen", "si-1");
  await next(page);
  await page.getByTestId("option-si-6-easiest-p11").click();
  for (let i = 0; i < 6; i++) await next(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-9");
  await page.getByTestId("option-si-9-part-2").click();
  await next(page);
  await expect(page).toHaveURL(/\/register\?next=%2Fdashboard$/);
  await page.getByRole("link", { name: "Keyinroq" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("next-step-card")).toHaveAttribute("data-part", "2");
  expect((await (await page.request.get("/api/account/lesson-progress")).json()).start).toMatchObject({ part: "2", exam: "lt1m" });
  // Lesson 0 of the part opens without an account.
  await page.goto("/learn/part-2-lesson-0");
  await expect(page).not.toHaveURL(/\/register/);
});

test("the welcome screen's \"Keyinroq\" goes Home, whose lessons card still offers the intro lesson", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.93.${run % 250}.9` });
  await page.goto("/register");
  await page.getByLabel("Email").fill(`later-${run}@example.com`);
  await page.getByLabel("Parol").fill(PASSWORD);
  await page.getByRole("button", { name: "Hisob ochish" }).click();
  await expect(page).toHaveURL(/\/welcome$/);
  await page.getByTestId("welcome-later").click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("lessons-card")).toHaveAttribute("data-lesson", "intro");
});
