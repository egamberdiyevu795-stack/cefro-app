import "server-only";
import { and, eq, gte, inArray, isNotNull, isNull } from "drizzle-orm";
import { PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP, type MapLesson } from "@/content/lesson-flow/map";
import { parseProgress } from "@/domain/lessons/progress";
import { lessonAccess, trialEndsAt } from "@/domain/plan";
import { accessLimitsOn } from "@/server/access/access-store";
import { capturePostHogEvent } from "@/server/analytics/track";
import { getEnv } from "@/server/config/env";
import { getDb, type Db } from "@/server/db/client";
import { analyticsEvents, users } from "@/server/db/schema";
import { logger } from "@/server/logging/logger";
import { createReminderLoginToken } from "./reminder-login";
import { BROADCAST_SENT } from "./broadcast";
import { INTRO_STEP, NEXT_DAY_SENT, REMINDERS_STOPPED, REMINDER_COPY, REMINDER_EVENTS, REMINDER_SENT, TRIAL_REMINDER_SENT, daysToExam, reminderUrl } from "./reminders";

/*
 * "Come back tomorrow" messages (owner, 20 Dec) to a student who has finished at least one real lesson. The older job
 * (reminders.ts) writes only to students who have not, so nobody is in both. Called four times an hour by GitHub Actions
 * (.github/workflows/bot-hourly.yml; Vercel Hobby crons run once a day) and once a day by Vercel as a fallback:
 *   main message, at the hour the student usually finishes lessons (09:00–19:00 Tashkent), no lesson today and
 *     last lesson yesterday → text 1; 3 days ago → text 2; exam in 1–3 days → text 3 in their place;
 *     from 10 days on → the approved weekly texts;
 *   late nudge (text 4), about 21:30: a lesson yesterday and none today.
 * Never more than 2 bot messages a day, and nothing on a day with a trial-end message, on the exam day or after it.
 * A row in analytics_events with a fixed id per student, day and message is written BEFORE sending, so two runs at the
 * same time cannot both send it. If over 5% of the students reached this week stop or block the bot, the late nudge pauses.
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Approved by Umid, 20 Dec: word for word.
export const NEXT_DAY_COPY = {
  yesterday: (dars: string, daqiqa: number) => `Kecha zo‘r ishladingiz💪 Bugun navbat «${dars}» darsida, atigi ${daqiqa} daqiqa. Ketma-ket qilsangiz, natija ancha tezlashadi😎`,
  threeDays: (dars: string, daqiqa: number) =>
    `3 kundan beri ko‘rinmayapsiz🥲 «${dars}» darsi sizni kutib turibdi, ${daqiqa} daqiqa xolos. Qani, oliy janoblari, bitta dars bilan prime davrlarga qaytamizmi?😁👇`,
  exam: (kun: number, dars: string, daqiqa: number) =>
    `Imtihoningizga ${kun} kun qoldi😨 Hozir eng foydalisi «${dars}» darsi, ${daqiqa} daqiqa. Imtihon kuni o‘zingizga rahmat aytasiz🤓`,
  late: (dars: string, daqiqa: number) =>
    `Kun tugashiga oz qoldi😱 Kecha dars qilgan edingiz, bugun ham «${dars}» darsini qilib qo‘ysangiz (${daqiqa} daqiqa), davomiylik uzilmaydi💪`,
} as const;

const MAPS: readonly (readonly MapLesson[])[] = [PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP];
/** Lessons without a roadmap time: the scored tests (5, as Part 1.2's roadmap says) and Part 2's practice. */
const OTHER_MINUTES: Readonly<Record<string, number>> = { "part-2-lesson-6": 10 };
const TEST_MINUTES = 5;

/** The main message waits for the student's hour, kept inside these (Tashkent); the late nudge has its own window. */
export const FIRST_HOUR = 9;
/** 19, not later, so an evening student's main message and the late nudge are over two hours apart. */
export const LAST_HOUR = 19;
const LATE_FROM = 21 * 60 + 20; // minutes of the day: GitHub starts its jobs a few minutes off the hour
const LATE_UNTIL = 22 * 60 + 45;
const MIN_GAP_MS = 1.5 * HOUR;
const WEEKLY_FROM_DAYS = 10;
const WEEKLY_UNTIL_DAYS = 56;
export const MAX_A_DAY = 2;
export const BACK_OFF_SHARE = 0.05;
/** Below this many messaged students one /stop would already be over 5%. */
export const BACK_OFF_MIN = 20;
/** How far back an earlier delivery is looked for: past the last weekly message (WEEKLY_UNTIL_DAYS). */
const REACHED_DAYS = 60;

const tashkent = (ms: number) => new Date(ms + 5 * HOUR);
const dayOf = (ms: number) => tashkent(ms).toISOString().slice(0, 10);
const daysBetween = (from: number, to: number) => Math.round((Date.parse(dayOf(to)) - Date.parse(dayOf(from))) / DAY);

/** Finished real lessons (not the two intros), oldest first. */
function finishedLessons(progressRaw: string | null): { step: string; at: number }[] {
  return Object.entries(parseProgress(progressRaw).done)
    .filter(([step]) => step !== INTRO_STEP && step !== "intro")
    .map(([step, at]) => ({ step, at }))
    .sort((a, b) => a.at - b.at);
}

/** The hour (Tashkent) this student most often finishes lessons at; a tie goes to the newer habit. Kept inside 09–19. */
export function usualHour(finishedAt: readonly number[]): number {
  if (finishedAt.length === 0) return 18;
  const count = new Map<number, number>();
  let best = 18;
  for (const at of [...finishedAt].sort((a, b) => a - b)) {
    const hour = tashkent(at).getUTCHours();
    const n = (count.get(hour) ?? 0) + 1;
    count.set(hour, n);
    if (n >= Math.max(...count.values())) best = hour;
  }
  return Math.min(LAST_HOUR, Math.max(FIRST_HOUR, best));
}

export interface NextUp {
  step: string;
  title: string;
  minutes: number;
}

/**
 * The first unfinished lesson of the part studied last; that part finished → the next part (after Part 3: Part 1.1). A
 * part's lesson 0 (its welcome) is skipped once a later lesson of the part is finished. Null when everything is done.
 */
export function nextUp(progressRaw: string | null): NextUp | null {
  const { done } = parseProgress(progressRaw);
  const last = finishedLessons(progressRaw).at(-1);
  const start = Math.max(0, MAPS.findIndex((map) => map.some((l) => l.step === last?.step)));
  for (let i = 0; i < MAPS.length; i++) {
    const map = MAPS[(start + i) % MAPS.length];
    const past = map.slice(1).some((l) => done[l.step]);
    const lesson = map.find((l, n) => !done[l.step] && !(n === 0 && past));
    if (lesson) return { step: lesson.step, title: lesson.title, minutes: lesson.minutes ?? OTHER_MINUTES[lesson.step] ?? TEST_MINUTES };
  }
  return null;
}

export type NextDayKind = "yesterday" | "three-days" | "exam" | "weekly" | "late";
export interface NextDayPlan {
  kind: NextDayKind;
  /** One main message and one late nudge a day at most. */
  slot: "main" | "late";
  next: NextUp;
  examDays?: number;
  /** Which weekly message since the last lesson (0 = the first). */
  week?: number;
}

export interface NextDayStudent {
  createdAt: Date;
  planUntil: string | null;
  lessonProgress: string | null;
  examDate: string | null;
  /** No limits apply (ACCESS_LIMITS off, or unlimited mocks given by the owner). */
  exempt: boolean;
}

/** One earlier bot message to this student. */
export interface SentMessage {
  name: string;
  at: number;
  kind?: string;
  blocked?: boolean;
}

/** Which message (if any) this student gets in this run. Pure. */
export function planNextDay(s: NextDayStudent, history: { sent: readonly SentMessage[]; stopped: boolean }, now: Date, lateAllowed = true): NextDayPlan | null {
  if (history.stopped) return null;
  const t = now.getTime();
  const lessons = finishedLessons(s.lessonProgress);
  const last = lessons.at(-1);
  if (!last) return null;
  const gap = daysBetween(last.at, t);
  if (gap < 1) return null; // studied today
  if (history.sent.some((m) => m.blocked && m.at > last.at)) return null; // blocked the bot and has not been back since

  const exam = daysToExam(s.examDate, now);
  if (exam !== null && exam <= 0) return null;
  const planUntil = s.planUntil ? new Date(s.planUntil) : null;
  const access = lessonAccess({ now, createdAt: s.createdAt, planUntil, exempt: s.exempt });
  if (access.kind === "locked") return null;
  if (access.kind === "trial" && dayOf(trialEndsAt(s.createdAt).getTime()) === dayOf(t)) return null; // the trial-end message's day

  const today = history.sent.filter((m) => dayOf(m.at) === dayOf(t));
  if (today.some((m) => m.name === TRIAL_REMINDER_SENT) || today.length >= MAX_A_DAY) return null;
  const next = nextUp(s.lessonProgress);
  if (!next) return null;

  const local = tashkent(t);
  const minute = local.getUTCHours() * 60 + local.getUTCMinutes();
  if (minute >= LATE_FROM) {
    if (!lateAllowed || minute > LATE_UNTIL || gap !== 1) return null;
    if (today.some((m) => m.kind === "late" || t - m.at < MIN_GAP_MS)) return null;
    return { kind: "late", slot: "late", next };
  }
  if (today.length > 0 || local.getUTCHours() < usualHour(lessons.map((l) => l.at))) return null;

  if (gap === 1 || gap === 3) {
    if (exam !== null && exam <= 3) return { kind: "exam", slot: "main", next, examDays: exam };
    return { kind: gap === 1 ? "yesterday" : "three-days", slot: "main", next };
  }
  if (gap < WEEKLY_FROM_DAYS || gap > WEEKLY_UNTIL_DAYS) return null;
  const since = history.sent.filter((m) => m.at > last.at);
  const newest = Math.max(0, ...since.map((m) => m.at));
  if (newest > 0 && daysBetween(newest, t) < 7) return null;
  return { kind: "weekly", slot: "main", next, week: since.filter((m) => m.kind === "weekly").length, ...(exam !== null ? { examDays: exam } : {}) };
}

export function nextDayText(plan: NextDayPlan): string {
  const { title, minutes } = plan.next;
  let body: string;
  if (plan.kind === "yesterday") body = NEXT_DAY_COPY.yesterday(title, minutes);
  else if (plan.kind === "three-days") body = NEXT_DAY_COPY.threeDays(title, minutes);
  else if (plan.kind === "exam") body = NEXT_DAY_COPY.exam(plan.examDays ?? 1, title, minutes);
  else if (plan.kind === "late") body = NEXT_DAY_COPY.late(title, minutes);
  else {
    const [a, c] = REMINDER_COPY.weekly;
    const turns = plan.examDays !== undefined ? [a, REMINDER_COPY.examDays(plan.examDays), c] : [a, c];
    body = turns[(plan.week ?? 0) % turns.length];
  }
  return `${body}\n\n${REMINDER_COPY.stopLine}`;
}

/** One bot message or /stop, for the week's share. `ok`: Telegram delivered it. */
export interface LostRow {
  userId: string | null;
  name: string;
  at: number;
  ok: boolean;
  blocked: boolean;
}

/**
 * The share of the students we reached this week who wrote /stop or blocked the bot. A block counts only when an earlier
 * message had reached that student (owner, 28 Dec): one who blocked the bot before our first message was not driven away
 * by it. `rows` may go back further than the week, so that an older delivery is seen. Pure.
 */
export function lostShare(rows: readonly LostRow[], since: number): { messaged: number; lost: number; backOff: boolean } {
  const firstReached = new Map<string | null, number>();
  for (const r of rows) if (r.ok) firstReached.set(r.userId, Math.min(r.at, firstReached.get(r.userId) ?? Infinity));
  const week = rows.filter((r) => r.at >= since);
  const lost = new Set(week.filter((r) => r.name === REMINDERS_STOPPED || (r.blocked && (firstReached.get(r.userId) ?? Infinity) < r.at)).map((r) => r.userId));
  const messaged = new Set([...lost, ...week.filter((r) => r.ok).map((r) => r.userId)]);
  return { messaged: messaged.size, lost: lost.size, backOff: messaged.size >= BACK_OFF_MIN && lost.size / messaged.size > BACK_OFF_SHARE };
}

async function send(token: string, chatId: string, text: string, url: string): Promise<{ ok: boolean; blocked: boolean }> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, reply_markup: { inline_keyboard: [[{ text: REMINDER_COPY.button, url }]] } }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return { ok: true, blocked: false };
    // 403 is also "can't initiate conversation" (never pressed Start): only a real block counts as a lost student.
    const body = (await response.json().catch(() => null)) as { description?: string } | null;
    return { ok: false, blocked: response.status === 403 && /blocked/i.test(body?.description ?? "") };
  } catch {
    return { ok: false, blocked: false };
  }
}

export interface NextDaySummary {
  checked: number;
  sent: number;
  failed: number;
  /** The late nudge is paused: too many students stopped or blocked the bot this week. */
  backOff: boolean;
  skipped: "off" | "no-bot" | null;
}

type Props = { kind?: string; ok?: boolean; blocked?: boolean } | null;

/** The hourly job. Safe to call at any time and as often as wanted: each student gets each message once. */
export async function sendNextDayReminders(now = new Date(), db?: Db): Promise<NextDaySummary> {
  const env = getEnv();
  const summary: NextDaySummary = { checked: 0, sent: 0, failed: 0, backOff: false, skipped: null };
  if (env.TELEGRAM_REMINDERS === "off") return { ...summary, skipped: "off" };
  const token = env.TELEGRAM_BOT_TOKEN;
  const origin = env.APP_URL;
  if (!token || !origin) return { ...summary, skipped: "no-bot" };
  const database = db ?? (await getDb());
  const limits = accessLimitsOn();
  const rows = await database
    .select({
      userId: users.id,
      telegramId: users.telegramId,
      email: users.email,
      createdAt: users.createdAt,
      planUntil: users.planUntil,
      lessonProgress: users.lessonProgress,
      examDate: users.examDate,
      unlimited: users.mocksUnlimited,
    })
    .from(users)
    .where(and(eq(users.kind, "registered"), eq(users.role, "student"), isNotNull(users.telegramId), isNull(users.mergedIntoUserId), isNotNull(users.lessonProgress)))
    .all();
  const candidates = rows.filter((r) => !/@example\.com$/i.test(r.email ?? "") && finishedLessons(r.lessonProgress).length > 0);
  summary.checked = candidates.length;
  if (candidates.length === 0) return summary;

  const recent = await database
    .select({ userId: analyticsEvents.userId, name: analyticsEvents.name, properties: analyticsEvents.properties, occurredAt: analyticsEvents.occurredAt })
    .from(analyticsEvents)
    .where(and(inArray(analyticsEvents.name, [...REMINDER_EVENTS, BROADCAST_SENT]), gte(analyticsEvents.occurredAt, new Date(now.getTime() - REACHED_DAYS * DAY).toISOString())))
    .all();
  const guard = lostShare(
    recent.map((r) => ({ userId: r.userId, name: r.name, at: Date.parse(r.occurredAt), ok: (r.properties as Props)?.ok === true, blocked: (r.properties as Props)?.blocked === true })),
    now.getTime() - 7 * DAY,
  );
  summary.backOff = guard.backOff;
  if (guard.backOff) logger.warn("Telegram late nudge paused: too many students stopped or blocked the bot", { messaged: guard.messaged, lost: guard.lost });

  const history = new Map<string, { sent: SentMessage[]; stopped: boolean }>();
  for (let i = 0; i < candidates.length; i += 500) {
    const events = await database
      .select({ userId: analyticsEvents.userId, name: analyticsEvents.name, properties: analyticsEvents.properties, occurredAt: analyticsEvents.occurredAt })
      .from(analyticsEvents)
      .where(and(inArray(analyticsEvents.name, [...REMINDER_EVENTS]), inArray(analyticsEvents.userId, candidates.slice(i, i + 500).map((c) => c.userId))))
      .all();
    for (const e of events) {
      const mine = history.get(e.userId!) ?? { sent: [], stopped: false };
      if (e.name === REMINDERS_STOPPED) mine.stopped = true;
      else mine.sent.push({ name: e.name, at: Date.parse(e.occurredAt), kind: (e.properties as Props)?.kind, blocked: (e.properties as Props)?.blocked });
      history.set(e.userId!, mine);
    }
  }

  for (const c of candidates) {
    const plan = planNextDay({ ...c, exempt: !limits || c.unlimited }, history.get(c.userId) ?? { sent: [], stopped: false }, now, !guard.backOff);
    if (!plan) continue;
    const id = `next-day:${c.userId}:${dayOf(now.getTime())}:${plan.slot}`;
    const properties = { kind: plan.kind, step: plan.next.step };
    const claimed = await database
      .insert(analyticsEvents)
      .values({ id, name: NEXT_DAY_SENT, source: "server", userId: c.userId, properties, occurredAt: now.toISOString() })
      .onConflictDoNothing()
      .returning({ id: analyticsEvents.id });
    if (claimed.length === 0) continue; // another run is sending it
    const loginToken = await createReminderLoginToken(database, c.userId, now).catch(() => null);
    const result = await send(token, c.telegramId!, nextDayText(plan), reminderUrl(origin, plan.next.step, loginToken));
    await database.update(analyticsEvents).set({ properties: { ...properties, ...result } }).where(eq(analyticsEvents.id, id)).run();
    await capturePostHogEvent(c.userId, REMINDER_SENT, { ...properties, ...result });
    if (result.ok) summary.sent += 1;
    else summary.failed += 1;
  }
  logger.info("Telegram next-day reminders", { ...summary });
  return summary;
}
