import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.TELEGRAM_BOT_TOKEN = "123456:TEST-broadcast";
  process.env.APP_URL = "https://cefro.test";
  process.env.TELEGRAM_ADMIN_CHAT_ID = "-100777";
});

import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { analyticsEvents, users } from "@/server/db/schema";
import { BATCH, BROADCAST_SENT, broadcastAudienceSize, broadcastId, inBroadcastAudience, lastLessonActivity, sendBroadcast, textProblem } from "./broadcast";
import { REMINDERS_STOPPED, REMINDER_COPY, TRIAL_REMINDER_SENT } from "./reminders";

const HOUR = 3600_000;
const DAY = 24 * HOUR;
// 21 Dec 2026, 09:00 UTC = 14:00 Tashkent.
const NOW = new Date("2026-12-21T09:00:00.000Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const TEXT = "Salom! Test xabar.";
let db: Db;
const sent: { chat_id: string; text: string; reply_markup: { inline_keyboard: { text: string; url: string }[][] } }[] = [];
let telegramOk = true;

const progressAt = (at: number) => ({ done: { "speaking-intro": at }, resume: {} });

async function addUser(id: string, opts: { age?: number; lastLesson?: number | null; email?: string; telegramId?: string | null; examDate?: string; role?: "student" | "teacher" } = {}) {
  await db
    .insert(users)
    .values({
      id,
      kind: "registered",
      email: opts.email ?? `${id}@cefro.test`,
      updatedAt: NOW,
      createdAt: ago(opts.age ?? 10 * DAY),
      telegramId: opts.telegramId === undefined ? `tg-${id}` : opts.telegramId,
      lessonProgress: opts.lastLesson === null || opts.lastLesson === undefined ? null : JSON.stringify(progressAt(NOW.getTime() - opts.lastLesson)),
      examDate: opts.examDate ?? null,
      role: opts.role ?? "student",
    })
    .run();
}

async function addEvent(userId: string, name: string, at: Date, properties: object | null = null) {
  await db.insert(analyticsEvents).values({ id: `${userId}-${name}-${at.getTime()}`, name, source: "server", userId, properties, occurredAt: at.toISOString() }).run();
}

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  sent.length = 0;
  telegramOk = true;
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (String(url).includes("/sendMessage")) sent.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ ok: telegramOk }), { status: telegramOk ? 200 : 403 });
  });
});
afterEach(() => {
  setDbForTesting(undefined);
  vi.unstubAllGlobals();
});

describe("inBroadcastAudience", () => {
  const c = (age: number, lastLesson: number | null, examDate: string | null = null) => ({
    createdAt: ago(age),
    lessonProgress: lastLesson === null ? null : JSON.stringify(progressAt(NOW.getTime() - lastLesson)),
    examDate,
  });
  const none = { stopped: false, messages: [] };
  const id = broadcastId(TEXT);

  it("takes a quiet student: no lesson for 3+ days, or never one", () => {
    expect(inBroadcastAudience(c(10 * DAY, 4 * DAY), none, id, NOW)).toBe(true);
    expect(inBroadcastAudience(c(10 * DAY, null), none, id, NOW)).toBe(true);
  });
  it("leaves out an active student, a new account, /stop, and a past exam", () => {
    expect(inBroadcastAudience(c(10 * DAY, 1 * DAY), none, id, NOW)).toBe(false);
    expect(inBroadcastAudience(c(1 * DAY, null), none, id, NOW)).toBe(false);
    expect(inBroadcastAudience(c(10 * DAY, null), { stopped: true, messages: [] }, id, NOW)).toBe(false);
    expect(inBroadcastAudience(c(10 * DAY, null, "2026-12-19"), none, id, NOW)).toBe(false);
    expect(inBroadcastAudience(c(10 * DAY, null, "2026-12-30"), none, id, NOW)).toBe(true);
  });
  it("leaves out anyone the bot wrote to today (Tashkent day), but not yesterday", () => {
    const todayMorning = Date.parse("2026-12-21T03:05:00.000Z"); // 08:05 Tashkent
    const yesterdayEvening = Date.parse("2026-12-20T13:00:00.000Z"); // 18:00 Tashkent
    expect(inBroadcastAudience(c(10 * DAY, null), { stopped: false, messages: [{ name: TRIAL_REMINDER_SENT, at: todayMorning }] }, id, NOW)).toBe(false);
    expect(inBroadcastAudience(c(10 * DAY, null), { stopped: false, messages: [{ name: TRIAL_REMINDER_SENT, at: yesterdayEvening }] }, id, NOW)).toBe(true);
  });
  it("one owner message per 3 days, and never the same text twice", () => {
    const other = broadcastId("Boshqa matn");
    expect(inBroadcastAudience(c(30 * DAY, null), { stopped: false, messages: [{ name: BROADCAST_SENT, at: NOW.getTime() - 2 * DAY, id: other }] }, id, NOW)).toBe(false);
    expect(inBroadcastAudience(c(30 * DAY, null), { stopped: false, messages: [{ name: BROADCAST_SENT, at: NOW.getTime() - 4 * DAY, id: other }] }, id, NOW)).toBe(true);
    expect(inBroadcastAudience(c(30 * DAY, null), { stopped: false, messages: [{ name: BROADCAST_SENT, at: NOW.getTime() - 20 * DAY, id }] }, id, NOW)).toBe(false);
  });
});

describe("text checks", () => {
  it("refuses an empty or too long text", () => {
    expect(textProblem("  ")).toBe("empty");
    expect(textProblem(123)).toBe("empty");
    expect(textProblem("x".repeat(1501))).toBe("too-long");
    expect(textProblem("Salom")).toBeNull();
  });
  it("last activity counts finished and opened lessons", () => {
    expect(lastLessonActivity(null)).toBeNull();
    expect(lastLessonActivity(JSON.stringify({ done: { "speaking-intro": 5 }, resume: { "part-2-lesson-1": { index: 1, completed: [], answers: {}, mistakes: {}, roundPeeks: {}, practice: {}, at: 9 } } }))).toBe(9);
  });
});

describe("sendBroadcast", () => {
  it("test goes to the admin chat only, with the /stop line and the button", async () => {
    await addUser("quiet");
    const result = await sendBroadcast(TEXT, "test", NOW);
    expect(result).toEqual({ mode: "test", ok: true });
    expect(sent).toHaveLength(1);
    expect(sent[0].chat_id).toBe("-100777");
    expect(sent[0].text).toBe(`${TEXT}\n\n${REMINDER_COPY.stopLine}`);
    expect(sent[0].reply_markup.inline_keyboard[0][0].text).toBe(REMINDER_COPY.button);
  });

  it("sends the owner's text word for word to quiet students only, once", async () => {
    await addUser("quiet", { lastLesson: 5 * DAY });
    await addUser("active", { lastLesson: 2 * HOUR });
    await addUser("fresh", { age: 1 * DAY });
    await addUser("stopped");
    await addEvent("stopped", REMINDERS_STOPPED, ago(10 * DAY));
    await addUser("trial-today");
    await addEvent("trial-today", TRIAL_REMINDER_SENT, new Date("2026-12-21T03:05:00.000Z"), { kind: "last-day-quiet" });
    await addUser("tester", { email: "tester@example.com" });
    await addUser("teacher", { role: "teacher" });
    await addUser("no-telegram", { telegramId: null });

    expect(await broadcastAudienceSize(TEXT, NOW)).toBe(1);
    const result = await sendBroadcast(TEXT, "send", NOW);
    expect(result).toEqual({ mode: "send", sent: 1, failed: 0, remaining: 0 });
    expect(sent.map((s) => s.chat_id)).toEqual(["tg-quiet"]);
    expect(sent[0].text.startsWith(TEXT)).toBe(true);
    expect(sent[0].reply_markup.inline_keyboard[0][0].url).toContain("https://cefro.test/");

    // Pressed twice: nobody gets it again.
    expect(await sendBroadcast(TEXT, "send", NOW)).toEqual({ mode: "send", sent: 0, failed: 0, remaining: 0 });
    expect(sent).toHaveLength(1);
  });

  it("goes in batches and records failed sends so they are not retried", async () => {
    for (let i = 0; i < BATCH + 3; i += 1) await addUser(`s${i}`);
    telegramOk = false;
    const first = await sendBroadcast(TEXT, "send", NOW);
    expect(first).toEqual({ mode: "send", sent: 0, failed: BATCH, remaining: 3 });
    telegramOk = true;
    const second = await sendBroadcast(TEXT, "send", NOW);
    expect(second).toEqual({ mode: "send", sent: 3, failed: 0, remaining: 0 });
  });
});
