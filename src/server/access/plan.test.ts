import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { accessGrants, practiceSessions, speakingAttempts, speakingTasks, users } from "@/server/db/schema";
import { accessLockFor, accessSummary, chargeForScoring, saveAccessSettings, setAccessLimitsForTesting } from "./access-store";
import { grantPlanByUserCode, lessonAccessFor, lessonsLocked } from "./plan";
import { getEnv } from "@/server/config/env";
import { TELEGRAM_COPY, handleUpdate } from "@/server/telegram/bot";
import { savePaymentCard } from "@/server/access/payment-card";
import { PART_LESSONS } from "@/domain/plan";
import { DEFAULT_ACCESS_SETTINGS } from "@/domain/access";
import { partOffers } from "@/domain/part-offer";
import { TRIAL } from "@/config/pricing";

// The trial and the plan as they work when the owner turns LESSONS_FREE off again.
const free = vi.hoisted(() => ({ on: false }));
vi.mock("@/config/pricing", async (original) => {
  const real = await original<typeof import("@/config/pricing")>();
  return { ...real, get LESSONS_FREE() { return free.on; } };
});

const STUDENT = "s1s1s1s1-s1s1-4s1s-8s1s-s1s1s1s1s1s1".replace(/s/g, "1");
const NEWBIE = "n3n3n3n3-n3n3-4n3n-8n3n-n3n3n3n3n3n3".replace(/n/g, "3");
const LAUNCH = new Date(TRIAL.startsAt);
const DAY = 24 * 60 * 60 * 1000;
const at = (base: Date, days: number) => new Date(base.getTime() + days * DAY);
let db: Db;

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  setAccessLimitsForTesting(true);
  await db.insert(users).values([
    { id: STUDENT, kind: "registered", email: "aziza@example.com", createdAt: new Date("2026-11-01T00:00:00Z") },
    { id: NEWBIE, kind: "registered", email: "new@example.com", createdAt: at(LAUNCH, 5) },
  ]).run();
});
afterEach(() => {
  setAccessLimitsForTesting(undefined);
  vi.unstubAllGlobals();
  free.on = false;
});

describe("the 10-day trial on the server", () => {
  it("gives an old account 10 days from launch and a new one 10 days from sign-up", async () => {
    expect(await lessonAccessFor(STUDENT, at(LAUNCH, 9))).toMatchObject({ kind: "trial", daysLeft: 1 });
    expect(await lessonsLocked(STUDENT, at(LAUNCH, 10))).toBe(true);
    expect(await lessonsLocked(NEWBIE, at(LAUNCH, 14))).toBe(false);
    expect(await lessonsLocked(NEWBIE, at(LAUNCH, 15))).toBe(true);
  });
  it("locks nobody while the limits are off (Preview, dev), and no visitor without an account row", async () => {
    setAccessLimitsForTesting(false);
    expect(await lessonsLocked(STUDENT, at(LAUNCH, 100))).toBe(false);
    setAccessLimitsForTesting(true);
    expect(await lessonsLocked(null, at(LAUNCH, 100))).toBe(false);
  });
  it("locks nobody while the lessons are free for everyone (owner, 23 Dec), and a bought plan still shows", async () => {
    free.on = true;
    expect(await lessonAccessFor(STUDENT, at(LAUNCH, 100))).toEqual({ kind: "open" });
    expect(await lessonsLocked(NEWBIE, at(LAUNCH, 100))).toBe(false);
    await db.update(users).set({ planUntil: at(LAUNCH, 120).toISOString() }).where(eq(users.id, STUDENT)).run();
    expect(await lessonAccessFor(STUDENT, at(LAUNCH, 100))).toMatchObject({ kind: "plan" });
  });
  it("never locks an account the owner gave unlimited mocks", async () => {
    await db.update(users).set({ mocksUnlimited: true }).where(eq(users.id, STUDENT)).run();
    expect(await lessonsLocked(STUDENT, at(LAUNCH, 100))).toBe(false);
  });
});

describe("grantPlanByUserCode (the bot's approve button)", () => {
  it("opens 30 days of lessons and adds 2 mocks, logged, and a second tap on the same button does nothing", async () => {
    const now = at(LAUNCH, 20);
    const first = await grantPlanByUserCode("11111111", "chat:1", now);
    expect(first).toMatchObject({ ok: true, userId: STUDENT, mocks: 2, until: at(now, 30) });
    expect(await grantPlanByUserCode("11111111", "chat:1", now)).toEqual({ ok: false, reason: "already_done" });
    const row = await db.select({ planUntil: users.planUntil, mocks: users.mocksGranted }).from(users).where(eq(users.id, STUDENT)).get();
    expect(row).toEqual({ planUntil: at(now, 30).toISOString(), mocks: 2 });
    expect(await db.select().from(accessGrants).all()).toHaveLength(1);
    expect(await lessonAccessFor(STUDENT, at(now, 29))).toMatchObject({ kind: "plan" });
    expect(await lessonsLocked(STUDENT, at(now, 31))).toBe(true);
  });
  it("adds a second payment to the end of the running plan", async () => {
    const now = at(LAUNCH, 20);
    await grantPlanByUserCode("11111111", "chat:1", now);
    const second = await grantPlanByUserCode("11111111", "chat:2", at(now, 10));
    expect(second).toMatchObject({ ok: true, until: at(now, 60) });
  });
  it("refuses an unknown code and a browser without an account", async () => {
    expect(await grantPlanByUserCode("99999999", "k", LAUNCH)).toEqual({ ok: false, reason: "no_account" });
    expect(await grantPlanByUserCode("bad", "k", LAUNCH)).toEqual({ ok: false, reason: "no_account" });
  });
});

describe("the subscription's AI checks (owner, 27 Dec): 10 of any part in 30 days", () => {
  const now = at(LAUNCH, 20);
  const PART3 = "c1-part3-social-media-under-16";
  const PART2 = "b2-part2-advice-from-someone";
  let n = 0;
  const pay = (part: "1.1" | "2" | "3", when = now) => chargeForScoring({ userId: STUDENT, part, mockSession: false, previousPaidWith: undefined, lesson8: false }, when);
  async function answer(taskId: string, paidWith: "plan" | "practice", when = now, status: "completed" | "failed" = "completed") {
    n += 1;
    await db.insert(speakingAttempts).values({ id: `p${n}`, userId: STUDENT, taskId, taskVersion: 1, attemptNumber: n, status, paidWith, createdAt: when.toISOString(), updatedAt: when.toISOString() }).run();
  }
  beforeEach(async () => {
    free.on = true;
    await db.insert(speakingTasks).values([
      { id: PART2, version: 1, level: "B2", part: 2, title: "T", content: {} },
      { id: PART3, version: 1, level: "C1", part: 3, title: "T", content: {} },
    ]).run();
  });

  it("opens every part, is paid one by one, a failed scoring gives the check back, and the eleventh is refused", async () => {
    expect(await accessLockFor(STUDENT, { practice: "3" }, now)).toBe("practice_limit");
    await grantPlanByUserCode("11111111", "chat:1", now);
    expect((await accessSummary(STUDENT, now)).planChecksLeft).toBe(10);
    for (const part of ["1.1", "1.2", "2", "3"] as const) expect(await accessLockFor(STUDENT, { practice: part }, now)).toBeNull();
    expect(await pay("3")).toEqual({ paidWith: "plan", retryPlan: null });
    await answer(PART3, "plan", now, "failed");
    expect((await accessSummary(STUDENT, now)).planChecksLeft).toBe(10);
    for (let i = 0; i < 10; i++) await answer(PART3, "plan");
    expect((await accessSummary(STUDENT, now)).planChecksLeft).toBe(0);
    await expect(pay("3")).rejects.toMatchObject({ status: 429 });
  });

  it("today's free answer of a part goes first, the subscription after it", async () => {
    await saveAccessSettings(STUDENT, { ...DEFAULT_ACCESS_SETTINGS, freePracticeByPart: { "1.1": 0, "1.2": 0, "2": 1, "3": 0 } }, now);
    await grantPlanByUserCode("11111111", "chat:1", now);
    expect((await pay("2")).paidWith).toBe("practice");
    await answer(PART2, "practice");
    expect((await pay("2")).paidWith).toBe("plan");
    expect(partOffers(await accessSummary(STUDENT, now))!["2"]).toEqual({ kind: "has", left: 10, plan: true });
    // A check paid by the subscription does not use up the next day's free one either.
    await answer(PART2, "plan");
    expect((await pay("2", at(now, 1))).paidWith).toBe("practice");
  });

  it("unused checks end with the 30 days, the mocks stay; bought again after that, a new ten", async () => {
    await grantPlanByUserCode("11111111", "chat:1", now);
    await answer(PART3, "plan");
    expect((await accessSummary(STUDENT, at(now, 29))).planChecksLeft).toBe(9);
    const over = await accessSummary(STUDENT, at(now, 31));
    expect([over.planChecksLeft, over.planUntil, over.mocksLeft]).toEqual([0, null, 2]);
    expect(await accessLockFor(STUDENT, { practice: "3" }, at(now, 31))).toBe("practice_limit");
    await grantPlanByUserCode("11111111", "chat:2", at(now, 40));
    expect((await accessSummary(STUDENT, at(now, 40))).planChecksLeft).toBe(10);
  });

  it("bought again while it runs: ten more join those left, and the days are added", async () => {
    await grantPlanByUserCode("11111111", "chat:1", now);
    await answer(PART3, "plan", at(now, 1));
    await grantPlanByUserCode("11111111", "chat:2", at(now, 10));
    const summary = await accessSummary(STUDENT, at(now, 45));
    expect([summary.planChecksLeft, summary.planUntil]).toEqual([19, at(now, 60)]);
  });

  it("a plan bought before the checks existed has none, and buying again starts them; a mock pack gives none", async () => {
    await db.update(users).set({ planUntil: at(now, 5).toISOString() }).where(eq(users.id, STUDENT)).run();
    expect((await accessSummary(STUDENT, now)).planChecksLeft).toBe(0);
    await grantPlanByUserCode("11111111", "chat:m", now, (await import("@/config/pricing")).MOCK_PACK);
    expect((await accessSummary(STUDENT, now)).planChecksLeft).toBe(0);
    await grantPlanByUserCode("11111111", "chat:1", now);
    expect((await accessSummary(STUDENT, now)).planChecksLeft).toBe(10);
  });
});

describe("the free mock for finishing a part", () => {
  it("adds one mock once every lesson of a part is finished, and is used up by one started mock", async () => {
    const done = Object.fromEntries(PART_LESSONS["1.2"].map((s) => [s, 1]));
    expect((await accessSummary(STUDENT)).mocksLeft).toBe(0);
    await db.update(users).set({ lessonProgress: JSON.stringify({ done, resume: {} }) }).where(eq(users.id, STUDENT)).run();
    expect((await accessSummary(STUDENT)).mocksLeft).toBe(1);
    await db.insert(practiceSessions).values({ id: "m1", userId: STUDENT, kind: "full_mock", taskIds: [], createdAt: LAUNCH.toISOString(), updatedAt: LAUNCH.toISOString() } as never).run();
    expect((await accessSummary(STUDENT)).mocksLeft).toBe(0);
  });
});

describe("the bot: request with an approve button, the admin's tap, the admin's reply", () => {
  const ADMIN = "777";
  type Sent = { method: string; body: Record<string, unknown> };
  let sent: Sent[];

  beforeEach(() => {
    const env = getEnv() as { TELEGRAM_BOT_TOKEN?: string; TELEGRAM_ADMIN_CHAT_ID?: string };
    env.TELEGRAM_BOT_TOKEN = "123:test";
    env.TELEGRAM_ADMIN_CHAT_ID = ADMIN;
    sent = [];
    vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
      const method = url.split("/").pop()!;
      sent.push({ method, body: JSON.parse(init.body) });
      const result = method === "getWebhookInfo" ? { url: "https://cefro.example/api/telegram/webhook", allowed_updates: ["message"] } : true;
      return new Response(JSON.stringify({ ok: true, result }), { status: 200 });
    });
  });
  afterEach(() => {
    const env = getEnv() as { TELEGRAM_BOT_TOKEN?: string; TELEGRAM_ADMIN_CHAT_ID?: string };
    env.TELEGRAM_BOT_TOKEN = undefined;
    env.TELEGRAM_ADMIN_CHAT_ID = undefined;
  });

  it("goes from the plan link to an open plan and a message to the student", async () => {
    await handleUpdate({ message: { message_id: 1, chat: { id: 4242, type: "private" }, from: { id: 4242, username: "aziza" }, text: "/start oylik-11111111" } });
    // An old webhook (messages only) is re-registered once with button taps added.
    expect(sent.find((s) => s.method === "setWebhook")?.body.allowed_updates).toEqual(["message", "callback_query"]);
    const toStudent = sent.find((s) => s.method === "sendMessage" && s.body.chat_id === 4242)!;
    expect(String(toStudent.body.text)).toContain("19\u00a0000 so‘m");
    // No card saved yet: the student is told the admin will send the payment details (as before).
    expect(String(toStudent.body.text)).toContain("Admin to‘lov ma’lumotini");
    const toAdmin = sent.find((s) => s.method === "sendMessage" && s.body.chat_id === ADMIN)!;
    expect(String(toAdmin.body.text)).toContain("Chat: 4242");
    const button = (toAdmin.body.reply_markup as { inline_keyboard: { callback_data: string }[][] }).inline_keyboard[0][0];
    expect(button.callback_data).toBe("plan:11111111:4242");

    sent = [];
    const adminMessage = { message_id: 50, chat: { id: Number(ADMIN), type: "private" }, text: String(toAdmin.body.text) };
    await handleUpdate({ callback_query: { id: "cb1", from: { id: Number(ADMIN) }, message: adminMessage, data: button.callback_data } });
    expect((await db.select({ p: users.planUntil }).from(users).where(eq(users.id, STUDENT)).get())?.p).toBeTruthy();
    expect(sent.map((s) => s.method)).toEqual(["answerCallbackQuery", "editMessageText", "sendMessage"]);
    expect(sent[2].body.chat_id).toBe("4242");
    expect(String(sent[2].body.text)).toContain("2 ta mock");

    // The same button again: nothing more is granted.
    sent = [];
    await handleUpdate({ callback_query: { id: "cb2", from: { id: Number(ADMIN) }, message: adminMessage, data: button.callback_data } });
    expect(sent.map((s) => s.method)).toEqual(["answerCallbackQuery"]);
    expect((await db.select({ m: users.mocksGranted }).from(users).where(eq(users.id, STUDENT)).get())?.m).toBe(2);

    // The admin replies to the request with the payment details: the student gets them.
    sent = [];
    await handleUpdate({ message: { message_id: 51, chat: { id: Number(ADMIN), type: "private" }, text: "Karta: 8600 …", reply_to_message: adminMessage } });
    expect(sent[0]).toMatchObject({ method: "sendMessage", body: { chat_id: "4242", text: "Admin: Karta: 8600 …" } });
  });

  it("with a card saved on Admin → Payments, the bot shows it at once as one-tap-copy <code>", async () => {
    await savePaymentCard("owner", { number: "1111222233334444", holder: "Test Owner" });
    await handleUpdate({ message: { message_id: 3, chat: { id: 4242, type: "private" }, from: { id: 4242, username: "aziza" }, text: "/start oylik-11111111" } });
    const toStudent = sent.find((s) => s.method === "sendMessage" && s.body.chat_id === 4242)!;
    expect(toStudent.body.parse_mode).toBe("HTML");
    expect(String(toStudent.body.text)).toContain("<code>1111222233334444</code>");
    expect(String(toStudent.body.text)).toContain("Test Owner");
  });

  it("one mock on its own: the bot's button adds 1 mock and leaves the lessons as they are", async () => {
    await handleUpdate({ message: { message_id: 9, chat: { id: 4243, type: "private" }, from: { id: 4243, username: "bek" }, text: "/start mock1-11111111" } });
    const toStudent = sent.find((s) => s.method === "sendMessage" && s.body.chat_id === 4243)!;
    expect(String(toStudent.body.text)).toContain("1 ta mock");
    expect(String(toStudent.body.text)).toContain("5\u00a0000 so‘m");
    const toAdmin = sent.find((s) => s.method === "sendMessage" && s.body.chat_id === ADMIN)!;
    const button = (toAdmin.body.reply_markup as { inline_keyboard: { callback_data: string }[][] }).inline_keyboard[0][0];
    expect(button.callback_data).toBe("buy:mock1:11111111:4243");
    const before = await db.select({ p: users.planUntil, m: users.mocksGranted }).from(users).where(eq(users.id, STUDENT)).get();
    sent = [];
    const adminMessage = { message_id: 60, chat: { id: Number(ADMIN), type: "private" }, text: String(toAdmin.body.text) };
    await handleUpdate({ callback_query: { id: "cb9", from: { id: Number(ADMIN) }, message: adminMessage, data: button.callback_data } });
    const after = await db.select({ p: users.planUntil, m: users.mocksGranted }).from(users).where(eq(users.id, STUDENT)).get();
    expect(after?.m).toBe((before?.m ?? 0) + 1);
    expect(after?.p).toBe(before?.p);
    expect(String(sent.find((s) => s.method === "sendMessage" && s.body.chat_id === "4243")?.body.text)).toBe(TELEGRAM_COPY.mockApproved(1));
  });

  it("a receipt photo reaches the owner's chat and the student is told it arrived", async () => {
    await handleUpdate({ message: { message_id: 7, chat: { id: 4242, type: "private" }, from: { id: 4242, username: "aziza" }, photo: [{}], caption: "chek" } });
    expect(sent.find((s) => s.method === "sendMessage" && s.body.chat_id === 4242)?.body.text).toBe(TELEGRAM_COPY.receiptReceived);
    expect(sent.find((s) => s.method === "copyMessage")?.body).toEqual({ chat_id: ADMIN, from_chat_id: 4242, message_id: 7 });
    expect(String(sent.find((s) => s.method === "sendMessage" && s.body.chat_id === ADMIN)?.body.text)).toContain("Chat: 4242");
  });

  it("refuses a tap from any chat but the admin chat", async () => {
    await handleUpdate({ callback_query: { id: "cb", from: { id: 1 }, message: { message_id: 9, chat: { id: 1, type: "private" } }, data: "plan:11111111:1" } });
    expect((await db.select({ p: users.planUntil }).from(users).where(eq(users.id, STUDENT)).get())?.p).toBeNull();
    expect(sent.filter((s) => s.method === "answerCallbackQuery")).toHaveLength(1);
  });
});
