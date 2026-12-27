import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { querySql, runSql } from "./db";
import { shortPartIntros } from "./short-intro";

/*
 * Growth, end to end on the real pages with mock providers: the English admin as separate pages (Overview, Students, New users,
 * Share links, Feedback), the personal invite link and its "N/5 do’st" counter, where a new account came from, the honesty card
 * after the first scored result, the "Nega bepul?" page, the feedback question and the "Fikr bildirish" link.
 * One run, in order: the later steps use the accounts and the link made by the earlier ones.
 */
test.describe.configure({ mode: "serial" });
test.setTimeout(240_000);

const run = process.env.E2E_RUN_ID ?? String(Date.now());
const PASSWORD = "correct horse battery staple";
const OWNER = `growth-owner-${run}@example.com`;
const email = (label: string) => `growth-${label}-${run}@example.com`;
const TASK_URL = "/practice/speaking/b2-part2-advice-from-someone";

async function newPage(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ permissions: ["microphone", "clipboard-read", "clipboard-write"] });
  await shortPartIntros(context);
  return { context, page: await context.newPage() };
}

async function register(page: Page, address: string) {
  await page.goto("/register");
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Parol").fill(PASSWORD);
  await page.getByRole("button", { name: "Hisob ochish" }).click();
  // A new account opens the welcome screen before the first lesson (Speakingga tanishtiruv); these tests go on from Home.
  await expect(page).toHaveURL(/\/welcome$/);
  await page.goto("/dashboard");
  await expect(page.getByRole("navigation", { name: "Asosiy" }).first()).toBeVisible();
}

async function recordAndSubmit(page: Page, speakMs = 2500) {
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await page.getByRole("button", { name: "Hozir gapirishni boshlash" }).click();
  await expect(page.getByRole("button", { name: "Tugatish", exact: true })).toBeVisible();
  await page.waitForTimeout(speakMs);
  await page.getByRole("button", { name: "Tugatish", exact: true }).click();
  await page.getByRole("button", { name: "Baribir tugatish" }).click();
}

const shared: { shareSlug?: string; inviteUrl?: string; aId?: string; bId?: string } = {};

test("a visitor can read “Nega bepul?” and a student gets a 404 on every admin page", async ({ browser }) => {
  const visitor = await newPage(browser);
  await visitor.page.goto("/nega-bepul");
  await expect(visitor.page.getByRole("heading", { name: "Nega CEFRO bepul?", level: 1 })).toBeVisible();
  expect(await visitor.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await visitor.context.close();

  const student = await newPage(browser);
  await register(student.page, email("student-a"));
  for (const path of ["/admin", "/admin/students", "/admin/new-users", "/admin/share-links", "/admin/feedback"]) {
    expect((await student.page.goto(path))?.status(), path).toBe(404);
  }
  for (const api of ["/api/admin/share-links", "/api/admin/settings", "/api/admin/users?q=a"]) expect((await student.page.request.get(api)).status(), api).toBe(404);
  const me = await querySql("select id from users where email = ?", [email("student-a")]);
  shared.aId = String(me[0].id);
  await student.context.close();
});

test("admin: Overview, then Students (one-click gifts with a confirmation sentence)", async ({ browser }) => {
  const owner = await newPage(browser);
  const { page } = owner;
  await register(page, OWNER);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Overview", level: 1 })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Admin pages" });
  await expect(nav.getByRole("link")).toHaveText(["Overview", "Students", "New users", "Share links", "Feedback", "Payments", "Bot message", "Review answers"]);
  for (const id of ["new-today", "new-week", "new-all", "active-today", "mocks-today"]) await expect(page.getByTestId(id)).toHaveText(/^\d+$/);
  await expect(page.getByTestId("new-all")).not.toHaveText("0");
  await expect(page.getByTestId("spend-today")).toHaveText("$0.00 of $20.00 daily limit");
  await expect(page.getByTestId("overview-invites")).toContainText("Friends who joined with an invite link");
  await expect(page.getByTestId("kill-switch-toggle")).toHaveText("Pause scoring");

  await nav.getByRole("link", { name: "Students" }).click();
  await expect(page.getByRole("heading", { name: "Students", level: 1 })).toBeVisible();
  await page.getByTestId("admin-search").fill("growth-student-a");
  await page.getByRole("button", { name: "Search" }).click();
  const card = page.getByTestId("student-card").filter({ hasText: email("student-a") });
  await expect(card).toHaveCount(1);
  await expect(card.getByTestId("balance-mocks")).toHaveText("0"); // no free full mock (owner, 10 Dec)
  await card.getByRole("button", { name: "Give 1 full mock" }).click();
  await expect(card.getByTestId("student-confirmation")).toHaveText(`Gave 1 full mock to ${email("student-a")}. They now have 1 full mock left.`);
  await expect(card.getByTestId("balance-mocks")).toHaveText("1");
  await card.getByRole("button", { name: "Give 1 retry" }).click();
  await expect(card.getByTestId("student-confirmation")).toHaveText(`Gave 1 retry to ${email("student-a")}. They now have 1 retry left.`);
  await expect(card.getByTestId("balance-retries")).toHaveText("1");
  // Recent changes lists both gifts.
  await page.reload();
  await expect(page.getByTestId("admin-grants")).toContainText("+1 full mock");
  await expect(page.getByTestId("admin-grants")).toContainText("+1 retry");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await owner.context.close();
});

test("admin: New users (defaults as sentences) and Share links (create, copy, counts)", async ({ browser }) => {
  const { page, context } = await newPage(browser);
  await page.goto("/login");
  await page.getByLabel("Email").fill(OWNER);
  await page.getByLabel("Parol").fill(PASSWORD);
  await page.getByRole("button", { name: "Kirish" }).click();
  await expect(page.getByRole("navigation", { name: "Asosiy" }).first()).toBeVisible();

  await page.goto("/admin/new-users");
  const card = page.getByTestId("admin-new-users");
  await expect(card).toContainText("Every new account gets");
  await expect(card).toContainText("Free single-part tests a day, for each part");
  for (const part of ["1-1", "1-2", "2", "3"]) await expect(page.getByTestId(`free-tests-${part}`)).toHaveValue("0");
  await expect(card).toContainText("friends who join.");
  await expect(page.getByTestId("invite-every")).toHaveValue("5");
  await expect(page.getByTestId("free-mocks")).toHaveValue("0");
  await expect(page.getByTestId("save-defaults")).toBeDisabled();
  await page.getByTestId("free-mocks").fill("2");
  await page.getByTestId("invite-every").fill("3");
  // Part 1.1 free, Part 1.2 not: each part has its own number.
  await page.getByTestId("free-tests-1-1").fill("1");
  await page.getByRole("button", { name: "Save defaults" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toHaveText("Saved. The new defaults apply to everyone now.");
  await page.reload();
  await expect(page.getByTestId("free-mocks")).toHaveValue("2");
  await expect(page.getByTestId("invite-every")).toHaveValue("3");
  await expect(page.getByTestId("free-tests-1-1")).toHaveValue("1");
  await expect(page.getByTestId("free-tests-1-2")).toHaveValue("0");
  // Back to the defaults, so nothing else in this run depends on this test.
  await page.getByTestId("free-mocks").fill("0");
  await page.getByTestId("invite-every").fill("5");
  await page.getByTestId("free-tests-1-1").fill("0");
  await page.getByRole("button", { name: "Save defaults" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  await page.goto("/admin/share-links");
  await expect(page.getByTestId("admin-link-list")).toContainText("No links yet");
  await expect(page.getByTestId("create-link")).toBeDisabled();
  await page.getByTestId("link-name").fill("Instagram bio");
  await page.getByRole("button", { name: "Create link" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Created" })).toHaveText("Created “Instagram bio”. Copy the link and post it.");
  const row = page.getByTestId("share-link").first();
  const url = await row.getByTestId("link-url").inputValue();
  const parsed = new URL(url);
  expect(Object.fromEntries(parsed.searchParams)).toMatchObject({ utm_source: "instagram-bio", utm_medium: "share", utm_campaign: "invite" });
  shared.shareSlug = parsed.searchParams.get("l")!;
  expect(shared.shareSlug).toMatch(/^[2-9a-z]{6}$/);
  await row.getByRole("button", { name: "Copy link" }).click();
  await expect(row.getByTestId("copy-link")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  await expect(row.getByTestId("link-signups")).toHaveText("0");
  await expect(row.getByTestId("link-first-answers")).toHaveText("0");

  await page.goto("/admin/feedback");
  await expect(page.getByTestId("feedback-list")).toContainText("No feedback yet.");
  await context.close();
});

test("invites: a personal link, where a friend came from, the counter, the honesty card and “Nega bepul?”", async ({ browser }) => {
  // Student A: the card on the Account page, with the counter at 0/5 and a copy button.
  const a = await newPage(browser);
  await a.page.goto("/login");
  await a.page.getByLabel("Email").fill(email("student-a"));
  await a.page.getByLabel("Parol").fill(PASSWORD);
  await a.page.getByRole("button", { name: "Kirish" }).click();
  await expect(a.page.getByRole("navigation", { name: "Asosiy" }).first()).toBeVisible();
  await a.page.goto("/profile");
  await expect(a.page.getByTestId("invite-counter")).toHaveText("0/5 do’st");
  await a.page.getByTestId("setting-invite").locator("summary").click();
  await expect(a.page.getByTestId("nega-bepul-link")).toHaveAttribute("href", "/nega-bepul");
  await expect(a.page.getByTestId("feedback-link")).toHaveAttribute("href", "https://t.me/Cefrobot");
  shared.inviteUrl = await a.page.getByTestId("invite-url").inputValue();
  expect(shared.inviteUrl).toMatch(/\/\?ref=[2-9a-z]{8}$/);
  await a.page.getByTestId("invite-copy").click();
  await expect(a.page.getByTestId("invite-copy")).toHaveText("Nusxalandi");
  expect(await a.page.evaluate(() => navigator.clipboard.readText())).toBe(shared.inviteUrl);

  // Friend B opens the link with UTM tags, signs up: the account remembers the inviter and the tags.
  const b = await newPage(browser);
  await b.page.goto(`${shared.inviteUrl}&utm_source=telegram&utm_campaign=friends`);
  await expect.poll(async () => (await b.context.cookies()).some((c) => c.name === "cefro_attr")).toBe(true);
  await register(b.page, email("friend-b"));
  const rowB = (await querySql("select id, referred_by_user_id, signup_utm from users where email = ?", [email("friend-b")]))[0];
  shared.bId = String(rowB.id);
  expect(rowB.referred_by_user_id).toBe(shared.aId);
  expect(JSON.parse(String(rowB.signup_utm))).toEqual({ source: "telegram", campaign: "friends" });

  // Friend C comes through the named share link.
  const c = await newPage(browser);
  await c.page.goto(`/?l=${shared.shareSlug}&utm_source=instagram-bio&utm_medium=share&utm_campaign=invite`);
  await expect.poll(async () => (await c.context.cookies()).some((x) => x.name === "cefro_attr")).toBe(true);
  await register(c.page, email("friend-c"));
  const rowC = (await querySql("select signup_link_id from users where email = ?", [email("friend-c")]))[0];
  expect(rowC.signup_link_id).not.toBeNull();
  await c.context.close();

  // B signed up but has not answered yet: A still sees 0/5 (a friend counts after the first scored answer).
  await a.page.reload();
  await expect(a.page.getByTestId("invite-counter")).toHaveText("0/5 do’st");
  await expect(a.page.getByTestId("invite-stats")).toHaveText("1 ta do’st ro’yxatdan o’tgan, 0 tasi birinchi javobini yuborgan.");

  // B's first scored answer: the honesty card under the result (not a pop-up over it), with the invite copy button and “Nega bepul?”.
  await b.page.goto(TASK_URL);
  await recordAndSubmit(b.page);
  await expect(b.page).toHaveURL(/\/result\/[0-9a-f-]{36}$/, { timeout: 60_000 });
  const honesty = b.page.getByTestId("honesty-card");
  await expect(honesty).toBeVisible({ timeout: 60_000 });
  await expect(honesty).toContainText("CEFRO hozir bepul. Bitta iltimos: foydali bo‘lsa, do‘stingizga yuboring.");
  await expect(b.page.getByRole("dialog")).toHaveCount(0);
  await honesty.getByTestId("honesty-copy").click();
  await expect(honesty.getByTestId("honesty-copy")).toHaveText("Nusxalandi");
  expect(await b.page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/\?ref=[2-9a-z]{8}$/);
  await expect(b.page.getByTestId("feedback-link").first()).toHaveAttribute("href", "https://t.me/Cefrobot");
  // “Nega bepul?” opens the explanation inside the same card; ✕ closes it and it does not come back on this visit.
  await honesty.getByTestId("honesty-link").click();
  await expect(honesty.getByTestId("why-free")).toBeVisible();
  await expect(honesty.getByRole("heading", { name: "Nega CEFRO bepul?" })).toBeVisible();
  await b.page.getByTestId("popup-honesty-close").click();
  await expect(b.page.getByTestId("honesty-card")).toHaveCount(0);

  // The counter moved for A and for the share link; the second answer of B has no honesty card.
  await a.page.reload();
  await expect(a.page.getByTestId("invite-counter")).toHaveText("1/5 do’st");
  await expect(a.page.getByTestId("invite-stats")).toHaveText("1 ta do’st ro’yxatdan o’tgan, 1 tasi birinchi javobini yuborgan.");
  await b.page.goto(TASK_URL);
  await recordAndSubmit(b.page, 2500);
  await expect(b.page).toHaveURL(/\/result\/[0-9a-f-]{36}$/, { timeout: 60_000 });
  await expect(b.page.getByRole("heading", { name: /^Part 2 · Ball/ })).toBeVisible({ timeout: 60_000 });
  await expect(b.page.getByTestId("honesty-card")).toHaveCount(0);
  await expect(b.page.getByTestId("feedback-link").first()).toBeVisible();
  await a.context.close();
  await b.context.close();
});

test("feedback: asked once after the Part 2 lessons, saved, then read on the admin Feedback page", async ({ browser }) => {
  const s = await newPage(browser);
  await s.page.goto("/login");
  await s.page.getByLabel("Email").fill(email("friend-b"));
  await s.page.getByLabel("Parol").fill(PASSWORD);
  await s.page.getByRole("button", { name: "Kirish" }).click();
  await expect(s.page.getByRole("navigation", { name: "Asosiy" }).first()).toBeVisible();
  await s.page.goto("/dashboard");
  await expect(s.page.getByTestId("growth-links")).toBeVisible();
  await expect(s.page.getByTestId("feedback-card")).toHaveCount(0); // the Part 2 lessons are not finished yet

  // The last Part 2 lesson is finished (the player saves this itself; here the state is set directly).
  await runSql("update users set lesson_progress = ? where email = ?", [JSON.stringify({ done: { "part-2-lesson-7": Date.now() }, resume: {} }), email("friend-b")]);
  await s.page.reload();
  const card = s.page.getByTestId("feedback-card");
  await expect(card).toHaveAttribute("data-kind", "part2_lessons", { timeout: 15_000 }); // a pop-up, a few seconds after the page
  await card.getByTestId("feedback-send").click();
  await expect(card.getByRole("alert")).toHaveText("Avval 0 dan 10 gacha baho tanlang.");
  await card.getByTestId("score-9").click();
  await expect(card.getByTestId("score-9")).toHaveAttribute("aria-checked", "true");
  await card.getByTestId("feedback-comment").fill("Darslar tushunarli bo’ldi");
  await card.getByTestId("feedback-send").click();
  await expect(card.getByTestId("feedback-thanks")).toBeVisible();
  await s.page.reload();
  await expect(s.page.getByTestId("feedback-card")).toHaveCount(0); // once
  await s.context.close();

  const owner = await newPage(browser);
  await owner.page.goto("/login");
  await owner.page.getByLabel("Email").fill(OWNER);
  await owner.page.getByLabel("Parol").fill(PASSWORD);
  await owner.page.getByRole("button", { name: "Kirish" }).click();
  await expect(owner.page.getByRole("navigation", { name: "Asosiy" }).first()).toBeVisible();
  await owner.page.goto("/admin/feedback");
  const line = owner.page.getByTestId("feedback-line");
  await expect(line).toHaveCount(1);
  await expect(line).toContainText("9/10");
  await expect(line).toContainText("After Part 2 lessons");
  await expect(line).toContainText("Darslar tushunarli bo’ldi");
  await expect(line).toContainText(email("friend-b"));
  await expect(owner.page.getByTestId("feedback-part2_lessons")).toContainText("9");

  // The share link counted friend C's sign-up; the Overview counted the invite and the first answer.
  await owner.page.goto("/admin/share-links");
  await expect(owner.page.getByTestId("link-signups").first()).toHaveText("1");
  await owner.page.goto("/admin");
  await expect(owner.page.getByTestId("overview-invites")).toContainText("1");
  await owner.context.close();
});
