import { expect, test, type Page } from "@playwright/test";
import { EXAM_PROMPT_SNOOZE_KEY } from "./exam-prompt-state";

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
  for (const id of ["si-1b", "si-2", "si-3", "si-4", "si-5", "si-6"]) {
    await next(page);
    await expect(screen(page)).toHaveAttribute("data-screen", id);
  }
  await expect(page.getByText("Bu partga **5 ball**")).toHaveCount(0); // bold, not raw markdown

  // Screen 6: answer choices with a hint (gone after the pick); a wrong pick shows the reply, and the black button moves on.
  await expect(page.getByTestId("choice-hint-si-6-easiest")).toHaveText("Javobni tanlang 👇");
  await expect(page.getByTestId("option-radio-p2")).toBeVisible();
  await page.getByTestId("option-si-6-easiest-p2").click();
  await expect(page.getByTestId("choice-hint-si-6-easiest")).toHaveCount(0);
  await expect(page.getByText(/^Aslida Part 1\.1 dan ball olish osonroq/)).toBeVisible();
  await next(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-7");

  // Leave halfway: Home shows "Davom etish", which reopens screen 7.
  await page.goto("/dashboard");
  const card = page.getByTestId("lessons-card");
  await expect(card).toHaveAttribute("data-lesson", "continue");
  await expect(card).toContainText("Tugallanmagan dars: Speakingga tanishtiruv");
  await card.getByRole("link", { name: "Davom etish" }).click();
  await expect(page).toHaveURL(/\/learn\/speaking-intro$/);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-7");

  await next(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-8");
  await expect(page.getByText(/Part 1\.1 va 1\.2 ning oxirgi darsida/)).toBeVisible();
  await next(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-9");

  // Screen 9: the button waits for both answers (the speaking date, then the part); a pick can be changed.
  await expect(page.getByTestId("lesson-next")).toBeDisabled();
  // The exact speaking date comes first, with no Skip; the range question shows only after "Aniq sanani bilmayman".
  await expect(page.getByTestId("exam-date-input")).toBeVisible();
  await expect(page.getByTestId("option-si-9-exam-gt3m")).toHaveCount(0);
  await page.getByTestId("exam-date-unknown").click();
  // "3 oydan ko‘p" shows the note; another answer hides it.
  await page.getByTestId("option-si-9-exam-gt3m").click();
  await expect(page.getByText(/^Imtihoningizga hali vaqt bor/)).toBeVisible();
  await page.getByTestId("option-si-9-exam-1to3m").click();
  await expect(page.getByText(/^Imtihoningizga hali vaqt bor/)).toHaveCount(0);
  await page.getByTestId("option-si-9-part-1.1").click();
  await page.getByTestId("option-si-9-part-2").click();
  await expect(page.getByTestId("option-si-9-part-2")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("option-si-9-part-1.1")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("lesson-next")).toHaveText("Birinchi darsni boshlash");
  await next(page);
  // Part 2 lesson 0 (the one-time CEFRO intro comes first and then returns to it).
  await expect(page).toHaveURL(/\/learn\/(part-2-lesson-0|intro\?next=%2Flearn%2Fpart-2-lesson-0)$/);

  // Home: the next Part 2 lesson.
  await page.goto("/dashboard");
  await expect(card).toHaveAttribute("data-lesson", "next");
  await expect(card).toContainText("Part 2 · 0 / 11 tugallandi · keyingisi: 0-dars");

  // Darslar: the intro row is open and done.
  await page.goto("/lessons");
  await expect(page.getByTestId("intro-progress")).toContainText("1 / 1 tugallandi");

  // No speaking date yet: Home asks for it as it opens (no ✕); "Hali bilmayman" hides it for now.
  await page.evaluate((key) => window.localStorage.removeItem(key), EXAM_PROMPT_SNOOZE_KEY);
  await page.goto("/dashboard");
  await expect(page.getByTestId("exam-date-prompt")).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Yopish" })).toHaveCount(0);
  await page.getByTestId("exam-prompt-not-yet").click();
  await expect(page.getByTestId("exam-date-prompt")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("lessons-card")).toBeVisible();
  await expect(page.getByTestId("exam-date-prompt")).toHaveCount(0);
});

test("a visitor with no account does the intro first, signs up after picking a part, and lands on that part's lesson", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.92.${run % 250}.9` });
  await page.goto("/");
  await page.getByRole("link", { name: "Birinchi darsni boshlash" }).click();
  await expect(page).toHaveURL(/\/learn\/speaking-intro$/);
  // ✕ on the first screen is never a dead end: a visitor goes back to the landing page.
  await page.getByTestId("lesson-exit").click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link", { name: "Birinchi darsni boshlash" }).click();
  await expect(page).toHaveURL(/\/learn\/speaking-intro$/);
  for (let i = 0; i < 6; i++) await next(page);
  await page.getByTestId("option-si-6-easiest-p11").click();
  await expect(page.getByText(/^To‘ppa-to‘g‘ri/)).toBeVisible();
  for (let i = 0; i < 3; i++) await next(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "si-9");
  // The exact speaking date, 20 days ahead (Uzbekistan's calendar day).
  const examDay = new Date(Date.now() + 20 * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" });
  await page.getByTestId("exam-date-input").fill(examDay);
  await page.getByTestId("option-si-9-part-1.2").click();
  await next(page);
  await expect(page).toHaveURL(/\/register\?next=%2Flearn%2Fpart-1-2-lesson-0$/);
  await page.getByLabel("Email").fill(`visitor-${run}@example.com`);
  await page.getByLabel("Parol").fill(PASSWORD);
  await page.getByRole("button", { name: "Hisob ochish" }).click();
  await expect(page).toHaveURL(/\/learn\/(part-1-2-lesson-0|intro\?next=%2Flearn%2Fpart-1-2-lesson-0)$/);
  // The pick, the finished intro and the speaking date joined the new account (Home counts down, never asks again).
  await page.evaluate((key) => window.localStorage.removeItem(key), EXAM_PROMPT_SNOOZE_KEY);
  await page.goto("/dashboard");
  await expect(page.getByTestId("lessons-card")).toContainText("Part 1.2");
  await expect(page.getByTestId("exam-date-prompt")).toHaveCount(0);
  // The welcome screen is only for a student who has not started: this one is sent on to their lesson.
  await page.goto("/welcome");
  await expect(page).toHaveURL(/\/learn\/(part-1-2-lesson-0|intro\?next=%2Flearn%2Fpart-1-2-lesson-0)$/);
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
