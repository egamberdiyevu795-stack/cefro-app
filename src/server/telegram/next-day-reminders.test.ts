import { LESSONS_FREE } from "@/config/pricing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.TELEGRAM_BOT_TOKEN = "123456:TEST-next-day";
  process.env.APP_URL = "https://cefro.test";
});

import { eq } from "drizzle-orm";
import { PART11_MAP, PART3_MAP } from "@/content/lesson-flow/map";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { analyticsEvents, users } from "@/server/db/schema";
import { lostShare, nextDayText, nextUp, planNextDay, sendNextDayReminders, usualHour, type NextDayStudent, type SentMessage } from "./next-day-reminders";
import { NEXT_DAY_SENT, REMINDERS_STOPPED, REMINDER_COPY, TRIAL_REMINDER_SENT } from "./reminders";

/** Tashkent wall clock. */
const at = (day: string, time = "18:10") => new Date(`${day}T${time}:00+05:00`);
const progress = (done: Record<string, Date>) => JSON.stringify({ done: Object.fromEntries(Object.entries(done).map(([k, v]) => [k, v.getTime()])), resume: {} });
const LESSON = "part-1-2-lesson-1";
/** A paying student who finished one lesson on 22 Dec at 18:00. */
const student = (extra: Partial<NextDayStudent> = {}): NextDayStudent => ({
  createdAt: at("2026-12-21"),
  planUntil: "2027-03-01T00:00:00.000Z",
  lessonProgress: progress({ [LESSON]: at("2026-12-22", "18:00") }),
  examDate: null,
  exempt: false,
  ...extra,
});
const none = { sent: [] as SentMessage[], stopped: false };
const sentAt = (d: Date, kind = "yesterday", name = NEXT_DAY_SENT): SentMessage => ({ name, at: d.getTime(), kind });

describe("planNextDay", () => {
  it("yesterday → text 1, three days → text 2, the days between → nothing", () => {
    expect(planNextDay(student(), none, at("2026-12-22", "20:30"))).toBeNull();
    expect(planNextDay(student(), none, at("2026-12-23"))?.kind).toBe("yesterday");
    expect(planNextDay(student(), none, at("2026-12-24"))).toBeNull();
    expect(planNextDay(student(), none, at("2026-12-25"))?.kind).toBe("three-days");
    expect(planNextDay(student(), none, at("2026-12-26"))).toBeNull();
  });
  it("uses Umid's texts with the next lesson's name and minutes, and the /stop line", () => {
    const text = nextDayText(planNextDay(student(), none, at("2026-12-23"))!);
    expect(text).toMatch(/^Kecha zo‘r ishladingiz💪 Bugun navbat «Rasm skeleti» darsida, atigi \d+ daqiqa\. Ketma-ket qilsangiz, natija ancha tezlashadi😎/);
    expect(text.endsWith(REMINDER_COPY.stopLine)).toBe(true);
  });
  it("an exam in 1–3 days takes the place of texts 1 and 2; nothing on the exam day or after", () => {
    const plan = planNextDay(student({ examDate: "2026-12-25" }), none, at("2026-12-23"))!;
    expect(plan).toMatchObject({ kind: "exam", examDays: 2 });
    expect(nextDayText(plan)).toContain("Imtihoningizga 2 kun qoldi😨");
    expect(planNextDay(student({ examDate: "2026-12-27" }), none, at("2026-12-23"))?.kind).toBe("yesterday");
    expect(planNextDay(student({ examDate: "2026-12-23" }), none, at("2026-12-23"))).toBeNull();
    expect(planNextDay(student({ examDate: "2026-12-22" }), none, at("2026-12-23"))).toBeNull();
  });
  it("waits for the student's usual hour", () => {
    const morning = student({ lessonProgress: progress({ [LESSON]: at("2026-12-22", "11:20") }) });
    expect(planNextDay(morning, none, at("2026-12-23", "10:10"))).toBeNull();
    expect(planNextDay(morning, none, at("2026-12-23", "11:10"))?.kind).toBe("yesterday");
    expect(planNextDay(student(), none, at("2026-12-23", "17:10"))).toBeNull();
  });
  it("text 4 late in the evening: only a lesson yesterday and none today, once", () => {
    const late = at("2026-12-23", "21:35");
    expect(planNextDay(student(), { ...none, sent: [sentAt(at("2026-12-23"))] }, late)).toMatchObject({ kind: "late", slot: "late" });
    expect(planNextDay(student(), none, at("2026-12-25", "21:35"))).toBeNull();
    expect(planNextDay(student({ lessonProgress: progress({ [LESSON]: at("2026-12-22"), "part-1-2-lesson-2": at("2026-12-23", "12:00") }) }), none, late)).toBeNull();
    expect(planNextDay(student(), { ...none, sent: [sentAt(at("2026-12-23", "21:31"), "late")] }, at("2026-12-23", "22:20"))).toBeNull();
    expect(planNextDay(student(), none, at("2026-12-23", "23:10"))).toBeNull();
    expect(planNextDay(student(), none, late, false)).toBeNull(); // backed off
  });
  it("never more than 2 a day, nothing on a trial-end day, or after /stop", () => {
    const now = at("2026-12-23", "21:35");
    expect(planNextDay(student(), { ...none, sent: [sentAt(at("2026-12-23", "09:10")), sentAt(at("2026-12-23", "18:10"))] }, now)).toBeNull();
    expect(planNextDay(student(), { ...none, sent: [sentAt(at("2026-12-23", "08:05"), "two-days", TRIAL_REMINDER_SENT)] }, now)).toBeNull();
    expect(planNextDay(student(), { sent: [], stopped: true }, at("2026-12-23"))).toBeNull();
    const trial = (created: string) => student({ planUntil: null, createdAt: at(created, "20:00") });
    expect(planNextDay(trial("2026-12-22"), none, at("2026-12-23"))?.kind).toBe("yesterday");
    expect(planNextDay(trial("2026-12-22"), none, at("2026-12-25"))?.kind ?? null).toBe(LESSONS_FREE ? "three-days" : null); // the 3-day trial's last day
    expect(planNextDay(trial("2026-12-21"), none, at("2026-12-25"))?.kind ?? null).toBe(LESSONS_FREE ? "three-days" : null); // locked once lessons are sold again
  });
  it("stops for a student who blocked the bot, until they study again", () => {
    const blocked = { ...sentAt(at("2026-12-23")), blocked: true };
    expect(planNextDay(student(), { ...none, sent: [blocked] }, at("2026-12-25"))).toBeNull();
    const back = student({ lessonProgress: progress({ [LESSON]: at("2026-12-22"), "part-1-2-lesson-2": at("2026-12-24") }) });
    expect(planNextDay(back, { ...none, sent: [blocked] }, at("2026-12-25"))?.kind).toBe("yesterday");
  });
  it("then the approved weekly texts, a week apart, taking turns; a finished lesson starts again", () => {
    const sent = [sentAt(at("2026-12-23")), sentAt(at("2026-12-25"), "three-days")];
    expect(planNextDay(student(), { ...none, sent }, at("2026-12-31"))).toBeNull();
    const first = planNextDay(student(), { ...none, sent }, at("2027-01-01"))!;
    expect(nextDayText(first)).toContain(REMINDER_COPY.weekly[0]);
    const later = [...sent, sentAt(at("2027-01-01"), "weekly")];
    expect(planNextDay(student(), { ...none, sent: later }, at("2027-01-07"))).toBeNull();
    expect(nextDayText(planNextDay(student(), { ...none, sent: later }, at("2027-01-08"))!)).toContain(REMINDER_COPY.weekly[1]);
    expect(planNextDay(student({ planUntil: "2027-09-01T00:00:00.000Z" }), none, at("2027-03-01"))).toBeNull();
  });
});

describe("next lesson and usual hour", () => {
  it("follows the part studied last; a finished part goes to the next one, Part 3 to Part 1.1", () => {
    expect(nextUp(progress({ "part-2-lesson-2": at("2026-12-20"), "part-1-2-lesson-1": at("2026-12-22") }))?.step).toBe("part-1-2-lesson-2");
    const all = (map: typeof PART11_MAP) => Object.fromEntries(map.map((l) => [l.step, at("2026-12-20")]));
    expect(nextUp(progress(all(PART11_MAP)))?.step).toBe("part-1-2-lesson-0");
    expect(nextUp(progress(all(PART3_MAP)))?.step).toBe("part-1-1-lesson-0");
  });
  it("is the most common hour, kept between 9 and 19", () => {
    expect(usualHour([])).toBe(18);
    const t = (time: string, day = "2026-12-20") => at(day, time).getTime();
    expect(usualHour([t("12:05"), t("15:00"), t("12:50", "2026-12-21")])).toBe(12);
    expect(usualHour([t("12:05"), t("15:00")])).toBe(15);
    expect(usualHour([t("23:40")])).toBe(19);
    expect(usualHour([t("02:40")])).toBe(9);
  });
});

describe("the 5% guard", () => {
  const NOW = at("2026-12-28").getTime();
  const WEEK = NOW - 7 * 24 * 60 * 60 * 1000;
  const reached = (n: number) => Array.from({ length: n }, (_, i) => ({ userId: `u${i}`, name: NEXT_DAY_SENT, at: at("2026-12-26").getTime(), ok: true, blocked: false }));
  const stop = (i: number) => ({ userId: `u${i}`, name: REMINDERS_STOPPED, at: at("2026-12-27").getTime(), ok: false, blocked: false });
  const block = (userId: string) => ({ userId, name: NEXT_DAY_SENT, at: at("2026-12-27").getTime(), ok: false, blocked: true });

  it("backs off over 5% of at least 20 students reached", () => {
    expect(lostShare([...reached(40), stop(1), stop(2)], WEEK).backOff).toBe(false); // exactly 5%
    expect(lostShare([...reached(40), stop(1), stop(2), block("u3")], WEEK).backOff).toBe(true);
    expect(lostShare([...reached(5), stop(1)], WEEK).backOff).toBe(false);
  });

  it("a student who had blocked the bot before our first message is not counted (Umid, 28 Dec)", () => {
    expect(lostShare([...reached(40), stop(1), block("a"), block("b"), block("c")], WEEK)).toEqual({ messaged: 40, lost: 1, backOff: false });
    // Reached by last week's message, blocked since: counted, though that delivery is older than the week.
    const older = { userId: "a", name: NEXT_DAY_SENT, at: at("2026-12-18").getTime(), ok: true, blocked: false };
    expect(lostShare([older, ...reached(40), stop(1), stop(2), block("a")], WEEK)).toEqual({ messaged: 41, lost: 3, backOff: true });
  });
});

describe("sendNextDayReminders", () => {
  let db: Db;
  const sent: { chat_id: string; text: string; reply_markup: { inline_keyboard: { url: string }[][] } }[] = [];
  let reply: () => Response;
  const add = (id: string, extra: Partial<typeof users.$inferInsert> = {}) =>
    db
      .insert(users)
      .values({ id, kind: "registered", email: `${id}@mail.test`, role: "student", telegramId: `tg-${id}`, createdAt: at("2026-12-21"), updatedAt: at("2026-12-21"), planUntil: "2027-03-01T00:00:00.000Z", lessonProgress: progress({ [LESSON]: at("2026-12-22", "18:00") }), ...extra })
      .run();
  beforeEach(async () => {
    db = await openDatabase(":memory:");
    setDbForTesting(db);
    sent.length = 0;
    reply = () => Response.json({ ok: true });
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (String(url).includes("/sendMessage")) sent.push(JSON.parse(String(init?.body)));
      return reply();
    });
  });
  afterEach(() => {
    setDbForTesting(undefined);
    vi.unstubAllGlobals();
  });
  const rows = () => db.select().from(analyticsEvents).where(eq(analyticsEvents.name, NEXT_DAY_SENT)).all();

  it("sends once however often it runs, also to a student with a scored answer; skips the others", async () => {
    await add("a", { firstScoredAt: "2026-12-22T14:00:00.000Z" });
    await add("intro-only", { lessonProgress: progress({ "speaking-intro": at("2026-12-22") }) });
    await add("teacher", { role: "teacher" });
    await add("no-telegram", { telegramId: null });
    const [x, y] = await Promise.all([sendNextDayReminders(at("2026-12-23"), db), sendNextDayReminders(at("2026-12-23"), db)]);
    expect(x.sent + y.sent).toBe(1);
    expect((await sendNextDayReminders(at("2026-12-23", "19:10"), db)).sent).toBe(0);
    expect(sent.map((m) => m.chat_id)).toEqual(["tg-a"]);
    expect(sent[0].reply_markup.inline_keyboard[0][0].url).toContain("part-1-2-lesson-2");
    expect((await sendNextDayReminders(at("2026-12-23", "21:35"), db)).sent).toBe(1);
    expect(sent[1].text).toContain("Kun tugashiga oz qoldi😱");
    expect((await rows()).map((r) => r.properties)).toEqual([expect.objectContaining({ kind: "yesterday", ok: true, blocked: false }), expect.objectContaining({ kind: "late" })]);
  });
  it("records a block, not a student who never pressed Start, as blocked", async () => {
    await add("a");
    reply = () => Response.json({ ok: false, description: "Forbidden: bot was blocked by the user" }, { status: 403 });
    expect(await sendNextDayReminders(at("2026-12-23"), db)).toMatchObject({ sent: 0, failed: 1 });
    expect((await rows())[0].properties).toMatchObject({ ok: false, blocked: true });
    await add("b");
    reply = () => Response.json({ ok: false, description: "Forbidden: bot can't initiate conversation with a user" }, { status: 403 });
    await sendNextDayReminders(at("2026-12-23", "18:40"), db);
    expect((await rows()).find((r) => r.userId === "b")?.properties).toMatchObject({ ok: false, blocked: false });
  });
});
