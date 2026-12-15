import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.TELEGRAM_BOT_TOKEN = "123456:TEST-reminders";
  process.env.APP_URL = "https://cefro.test";
});

import { eq } from "drizzle-orm";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { analyticsEvents, users } from "@/server/db/schema";
import { handleUpdate } from "./bot";
import { COMEBACK_AFTER_MS, REMINDER_COPY, REMINDER_SENT, dueComeback, nextLesson, planReminder, reminderText, sendDueReminders } from "./reminders";

const HOUR = 3600_000;
const NOW = new Date("2026-12-11T13:00:00.000Z");
const ago = (h: number) => new Date(NOW.getTime() - h * HOUR);
let db: Db;
const sent: { chat_id: string; text: string; reply_markup: { inline_keyboard: { url: string }[][] } }[] = [];
let telegramOk = true;

async function addUser(id: string, opts: { hoursAgo: number; telegramId?: string | null; progress?: object; scored?: boolean; role?: "student" | "teacher" }) {
  await db
    .insert(users)
    .values({
      id,
      kind: "registered",
      email: `${id}@example.com`,
      updatedAt: NOW,
      createdAt: ago(opts.hoursAgo),
      telegramId: opts.telegramId === undefined ? `tg-${id}` : opts.telegramId,
      lessonProgress: opts.progress ? JSON.stringify(opts.progress) : null,
      firstScoredAt: opts.scored ? NOW.toISOString() : null,
      role: opts.role ?? "student",
    })
    .run();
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

describe("which lesson a reminder links", () => {
  const resume = (at: number) => ({ index: 2, completed: [], answers: {}, mistakes: {}, roundPeeks: {}, practice: {}, at });
  it("is the intro until it is finished", () => {
    expect(nextLesson(null)).toEqual({ kind: "intro", step: "speaking-intro" });
    expect(nextLesson(JSON.stringify({ done: { intro: 1 }, resume: { "speaking-intro": resume(100) } }))).toEqual({ kind: "intro", step: "speaking-intro" });
  });
  it("after the intro, the chosen part's first lesson (Part 1.2 when none was chosen)", () => {
    expect(nextLesson(JSON.stringify({ done: { "speaking-intro": 1 }, resume: {} }))).toEqual({ kind: "part", step: "part-1-2-lesson-0", part: "1.2" });
    expect(nextLesson(JSON.stringify({ done: { "speaking-intro": 1 }, resume: {}, start: { part: "unknown", at: 5 } }))).toMatchObject({ step: "part-1-2-lesson-0" });
    expect(nextLesson(JSON.stringify({ done: { "speaking-intro": 1 }, resume: {}, start: { part: "3", at: 5 } }))).toEqual({ kind: "part", step: "part-3-lesson-0", part: "3" });
  });
  it("an unfinished lesson wins: the one opened last", () => {
    const progress = JSON.stringify({ done: { intro: 1 }, resume: { "part-2-lesson-1": resume(100), "part-1-2-lesson-1": resume(200) } });
    expect(nextLesson(progress)).toEqual({ kind: "resume", step: "part-1-2-lesson-1" });
  });
  it("each case gets its own text, and every one the /stop line", () => {
    expect(reminderText({ n: 1, next: { kind: "intro", step: "intro" } })).toContain(REMINDER_COPY.intro);
    expect(reminderText({ n: 1, next: { kind: "part", step: "part-3-lesson-0", part: "3" } })).toContain("Part 3 darsini");
    expect(reminderText({ n: 1, next: { kind: "resume", step: "part-2-lesson-1" } })).toContain(REMINDER_COPY.resume);
    const last = reminderText({ n: 2, next: { kind: "intro", step: "intro" } });
    expect(last).toContain(REMINDER_COPY.second);
    expect(last).not.toContain("Bu oxirgi eslatma."); // 15 Dec: weekly reminders follow
    expect(last.endsWith(REMINDER_COPY.stopLine)).toBe(true);
  });
});

describe("planReminder", () => {
  const c = (hoursAgo: number, progress: object | null = null) => ({ userId: "u", telegramId: "1", createdAt: ago(hoursAgo), lessonProgress: progress ? JSON.stringify(progress) : null, firstScoredAt: null });
  it("waits 20 hours, then sends the 1st, and nothing for an account older than 7 days", () => {
    expect(planReminder(c(10), { sentAt: [], stopped: false }, NOW)).toBeNull();
    expect(planReminder(c(21), { sentAt: [], stopped: false }, NOW)?.n).toBe(1);
    expect(planReminder(c(24 * 8), { sentAt: [], stopped: false }, NOW)).toBeNull();
  });
  it("sends the 2nd only after 3 days and 44 hours after the 1st", () => {
    expect(planReminder(c(48), { sentAt: [ago(24).toISOString()], stopped: false }, NOW)).toBeNull();
    expect(planReminder(c(72), { sentAt: [ago(24).toISOString()], stopped: false }, NOW)).toBeNull();
    expect(planReminder(c(72), { sentAt: [ago(48).toISOString()], stopped: false }, NOW)?.n).toBe(2);
  });
  it("15 Dec: then one a week, until the exam day passes or 8 weeks after sign-up", () => {
    const two = (lastHoursAgo: number) => ({ sentAt: [ago(lastHoursAgo + 48).toISOString(), ago(lastHoursAgo).toISOString()], stopped: false });
    expect(planReminder(c(120), two(48), NOW)).toBeNull(); // not a week yet
    expect(planReminder(c(24 * 12), two(24 * 7), NOW)).toMatchObject({ n: 3 });
    expect(planReminder(c(24 * 60), two(24 * 7), NOW)).toBeNull(); // past 8 weeks
    expect(planReminder({ ...c(24 * 12), examDate: "2026-12-01" }, two(24 * 7), NOW)).toBeNull(); // exam passed
    expect(planReminder({ ...c(24 * 12), examDate: "2026-12-31" }, two(24 * 7), NOW)?.examDays).toBeGreaterThan(0);
    expect(planReminder(c(24 * 12), { ...two(24 * 7), stopped: true }, NOW)).toBeNull();
  });
  it("the weekly texts take turns, counting the days only when the exam date is known", () => {
    const next = { kind: "intro", step: "speaking-intro" } as const;
    expect(reminderText({ n: 3, next })).toContain(REMINDER_COPY.weekly[0]);
    expect(reminderText({ n: 4, next })).toContain(REMINDER_COPY.weekly[1]);
    expect(reminderText({ n: 4, next, examDays: 9 })).toContain("Imtihoningizga 9 kun qoldi");
    expect(reminderText({ n: 5, next, examDays: 2 })).toContain(REMINDER_COPY.weekly[1]);
    expect(reminderText({ n: 6, next }).endsWith(REMINDER_COPY.stopLine)).toBe(true);
  });
  it("stops for /stop, a finished lesson (the intros do not count) or a scored answer", () => {
    expect(planReminder(c(30, { done: { "speaking-intro": 1 }, resume: {} }), { sentAt: [], stopped: false }, NOW)?.n).toBe(1);
    expect(planReminder(c(30), { sentAt: [], stopped: true }, NOW)).toBeNull();
    expect(planReminder(c(30, { done: { "part-1-2-lesson-0": 1 }, resume: {} }), { sentAt: [], stopped: false }, NOW)).toBeNull();
    expect(planReminder(c(30, { done: { intro: 1 }, resume: {} }), { sentAt: [], stopped: false }, NOW)?.n).toBe(1);
    expect(planReminder({ ...c(30), firstScoredAt: NOW.toISOString() }, { sentAt: [], stopped: false }, NOW)).toBeNull();
  });
});

describe("the daily job", () => {
  it("writes once to each due Telegram student, with a lesson button, and not again on a second run", async () => {
    await addUser("due", { hoursAgo: 30 });
    await addUser("fresh", { hoursAgo: 5 });
    await addUser("email-only", { hoursAgo: 30, telegramId: null });
    await addUser("learner", { hoursAgo: 30, progress: { done: { "part-1-2-lesson-0": 1 }, resume: {} } });
    await addUser("teacher", { hoursAgo: 30, role: "teacher" });
    const summary = await sendDueReminders(NOW);
    expect(summary).toMatchObject({ sent: 1, failed: 0 });
    expect(sent).toHaveLength(1);
    expect(sent[0].chat_id).toBe("tg-due");
    expect(sent[0].text).toContain(REMINDER_COPY.intro);
    expect(sent[0].text).toContain("/stop");
    expect(sent[0].reply_markup.inline_keyboard[0][0].url).toMatch(/^https:\/\/cefro.test\/api\/auth\/reminder-login\?token=[A-Za-z0-9_-]{43}&step=speaking-intro$/);
    await sendDueReminders(NOW);
    expect(sent).toHaveLength(1);
  });

  it("counts a failed send (bot never started) as sent, so it is not retried every day", async () => {
    await addUser("blocked", { hoursAgo: 30 });
    telegramOk = false;
    expect(await sendDueReminders(NOW)).toMatchObject({ sent: 0, failed: 1 });
    telegramOk = true;
    await sendDueReminders(new Date(NOW.getTime() + 1 * HOUR));
    expect(sent).toHaveLength(1);
    const rows = await db.select().from(analyticsEvents).where(eq(analyticsEvents.name, REMINDER_SENT)).all();
    expect(rows).toHaveLength(1);
  });

  it("/stop in the bot ends the reminders", async () => {
    await addUser("quiet", { hoursAgo: 30, telegramId: "555" });
    await handleUpdate({ message: { message_id: 1, chat: { id: 555, type: "private" }, from: { id: 555 }, text: "/stop" } });
    expect(sent.at(-1)?.text).toBe(REMINDER_COPY.stopped);
    sent.length = 0;
    expect(await sendDueReminders(NOW)).toMatchObject({ sent: 0 });
    expect(sent).toHaveLength(0);
  });
});

describe("comeback reminder (exam more than 3 months away)", () => {
  const picked = Date.parse("2026-12-14T10:00:00Z");
  const progress = (exam?: string) => JSON.stringify({ done: { "speaking-intro": picked }, resume: {}, start: { part: "2", at: picked, ...(exam && { exam }) } });
  const after = (ms: number) => new Date(picked + ms);
  const fresh = { comebackSent: false, stopped: false };

  it("is due about 8 weeks after a \"3 oydan ko‘p\" pick, once", () => {
    expect(dueComeback(progress("gt3m"), fresh, after(COMEBACK_AFTER_MS - 60_000))).toBe(false);
    expect(dueComeback(progress("gt3m"), fresh, after(COMEBACK_AFTER_MS))).toBe(true);
    expect(dueComeback(progress("gt3m"), { comebackSent: true, stopped: false }, after(COMEBACK_AFTER_MS))).toBe(false);
  });

  it("never for other answers, for older picks with no answer, or after /stop", () => {
    for (const exam of ["lt2w", "lt1m", "1to3m", "unknown", undefined]) expect(dueComeback(progress(exam), fresh, after(COMEBACK_AFTER_MS * 2))).toBe(false);
    expect(dueComeback(progress("gt3m"), { comebackSent: false, stopped: true }, after(COMEBACK_AFTER_MS))).toBe(false);
  });

  it("has a /stop line and no plain apostrophe", () => {
    expect(REMINDER_COPY.comeback).not.toContain("'");
  });
});
