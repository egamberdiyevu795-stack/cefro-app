import "server-only";
import { and, eq, gte, inArray, isNotNull, isNull, like, lte } from "drizzle-orm";
import { SPEAKING_INTRO_STEP, UNKNOWN_START_PART } from "@/content/lesson-flow/speaking-intro";
import { parseProgress } from "@/domain/lessons/progress";
import { getEnv } from "@/server/config/env";
import { getDb, type Db } from "@/server/db/client";
import { analyticsEvents, users } from "@/server/db/schema";
import { capturePostHogEvent } from "@/server/analytics/track";
import { REMINDER_LOGIN_PATH, REMINDER_SOURCE, createReminderLoginToken } from "./reminder-login";
import { newId } from "@/server/ids";
import { logger } from "@/server/logging/logger";

/*
 * Lesson reminders through the CEFRO bot (11 Dec: 71% of new accounts never opened a lesson). Once a day (vercel.json cron,
 * 13:00 UTC = 18:00 Tashkent) the bot writes to a student who signed in with Telegram and has not finished a lesson yet:
 *   1st message: at least 20 hours after sign-up (an account up to 7 days old);
 *   2nd and last: at least 3 days after sign-up and 44 hours after the 1st, if still no lesson is finished.
 *   then (owner, 15 Dec: "keep sending"): one a week while the exam has not passed, up to 8 weeks after sign-up.
 * "/stop" to the bot ends them for good. Nothing is stored in a new table:
 * each message and each "/stop" is a row in `analytics_events` (deleted with the account). A failed send (the student never
 * pressed Start in the bot, or blocked it) counts as sent, so nobody is tried again and again.
 */

export const REMINDER_SENT = "telegram_reminder_sent";
export const REMINDERS_STOPPED = "telegram_reminders_stopped";
/** Server bookkeeping, not a student's activity: left out of "active today" (server/growth/overview.ts). */
export const REMINDER_COMEBACK_SENT = "telegram_comeback_sent";
/** "Your free trial ends" (server/telegram/trial-reminders.ts): server bookkeeping too. */
export const TRIAL_REMINDER_SENT = "telegram_trial_reminder_sent";
/** The next-day messages to students who already finish lessons (server/telegram/next-day-reminders.ts). */
export const NEXT_DAY_SENT = "telegram_next_day_sent";
export const REMINDER_EVENTS = [REMINDER_SENT, REMINDERS_STOPPED, REMINDER_COMEBACK_SENT, TRIAL_REMINDER_SENT, NEXT_DAY_SENT] as const;
export { REMINDER_SOURCE };

/**
 * The reminder button's link. With a one-time token: signs the student in (Telegram's browser usually has no session) and
 * opens the lesson (server/telegram/reminder-login.ts). Without one: the lesson itself. Both end on ?manba=telegram-eslatma.
 */
export function reminderUrl(origin: string, step: string, loginToken?: string | null): string {
  if (loginToken) return `${origin}${REMINDER_LOGIN_PATH}?${new URLSearchParams({ token: loginToken, step })}`;
  return `${origin}/learn/${step}?manba=${REMINDER_SOURCE}`;
}

const HOUR = 60 * 60 * 1000;
export const FIRST_AFTER_MS = 20 * HOUR;
export const FIRST_UNTIL_MS = 7 * 24 * HOUR;
export const SECOND_AFTER_MS = 68 * HOUR; // "3 days" for a daily job that runs at a fixed hour
export const SECOND_GAP_MS = 44 * HOUR;
export const SECOND_UNTIL_MS = 10 * 24 * HOUR;
/** Weekly reminders after the 2nd (a week for a daily job that runs at a fixed hour), for accounts up to 8 weeks old. */
export const WEEKLY_GAP_MS = 164 * HOUR;
export const WEEKLY_UNTIL_MS = 56 * 24 * HOUR;
/** The speaking intro every new student starts with; its last screen asks which part to begin. */
export const INTRO_STEP = SPEAKING_INTRO_STEP;
/** Each part's first lesson. A student who picked no part (or "Bilmayman") goes to the default start, Part 1.1 (Umid, 28 Dec). */
export const PART_FIRST_LESSON = { "1.1": "part-1-1-lesson-0", "1.2": "part-1-2-lesson-0", "2": "part-2-lesson-0", "3": "part-3-lesson-0" } as const;
export type ChosenPart = keyof typeof PART_FIRST_LESSON;
export const DEFAULT_PART: ChosenPart = UNKNOWN_START_PART;

// The owner's texts (11 Dec), word for word, except `intro` and `part` which are DRAFTS waiting for his approval.
const HELLO = "Assalomu alaykum!";
export const REMINDER_COPY = {
  intro: `${HELLO} CEFRO’da hisob ochdingiz, lekin birinchi darsni hali boshlamadingiz. Birinchi dars atigi 3 daqiqa: speakingda qaysi partdan ball olish osonligini bilib olasiz. Darslar bepul.`,
  part: (part: ChosenPart) => `${HELLO} Tanishtiruv darsini tugatdingiz, zo‘r! Endi o‘zingiz tanlagan Part ${part} darsini boshlang: birinchi dars bir necha daqiqa xolos.`,
  resume: `${HELLO} CEFRO’dagi darsingiz yarmida qolib ketibti😭 Imtihonga ham ko’p qolgani yo’q. Iltimos, to‘xtagan joyingizdan davom eting, hali raxmat aytasiz😁`,
  // 15 Dec: "Bu oxirgi eslatma." removed (weekly reminders follow).
  second: "Imtihongacha ozgina qoldi😨 Bugun 10 daqiqa ajratib, hech bo’lmasa bitta dars ko’rib qo’ying oliy janoblari! Albatta foydali bo’ladi🤓",
  // Weekly, approved by Umid 15 Dec; `examDays` only for a student whose exam date is known.
  weekly: [
    "Bir haftadan beri ko‘rinmayapsiz😢 Speaking o‘z-o‘zidan yaxshilanib qolmaydi-da, oliy janoblari! Bugun bitta dars, atigi 10 daqiqa💪",
    "CEFRO sizni sog‘indi🥲 To‘xtagan joyingiz saqlanib turibdi, bir bosishda davom etasiz👇",
  ],
  examDays: (days: number) => `Imtihoningizga ${days} kun qoldi⏳ Har kuni bitta dars ham katta farq qiladi. Qani, bugun boshlaymizmi?😎`,
  // Approved by Umid 13 Dec: the one reminder for a student who said the exam is more than 3 months away (about 8 weeks later).
  comeback: `${HELLO} Bir necha hafta oldin imtihoningizga 3 oydan ko‘p vaqt borligini aytgan edingiz. Agar imtihoningizga 3–4 hafta qolgan bo‘lsa, darslarni boshlash vaqti keldi. Darslar bepul.`,
  button: "Darsni ochish",
  stopLine: "Eslatmalarni to‘xtatish uchun /stop deb yozing.",
  stopped: "Eslatmalar to‘xtatildi. Bot sizga boshqa eslatma yubormaydi.",
} as const;

export interface ReminderCandidate {
  userId: string;
  telegramId: string;
  createdAt: Date;
  lessonProgress: string | null;
  firstScoredAt: string | null;
  /** "YYYY-MM-DD" (Tashkent), or null. */
  examDate?: string | null;
}

export interface ReminderHistory {
  sentAt: string[]; // ISO times of earlier reminders, any order
  stopped: boolean;
}

/** n: 1 and 2 as before; 3 and on are the weekly ones. `examDays`: days to a known exam (the weekly text that counts them). */
export type ReminderPlan = { n: number; next: NextStep; examDays?: number } | null;

export type NextStep =
  | { kind: "resume"; step: string }
  | { kind: "intro"; step: string }
  | { kind: "part"; step: string; part: ChosenPart };

/** The part the student picked on the intro's last screen, or null. */
export function chosenPart(progressRaw: string | null): ChosenPart | null {
  const part = parseProgress(progressRaw).start?.part;
  return part && part !== "unknown" ? part : null; // "Bilmayman" = no choice
}

/** The student's real next step: an unfinished lesson (the one opened last), else the intro, else their part's first lesson. */
export function nextLesson(progressRaw: string | null): NextStep {
  const progress = parseProgress(progressRaw);
  const open = Object.entries(progress.resume)
    .filter(([step]) => step !== INTRO_STEP && step !== "intro" && !progress.done[step])
    .sort((a, b) => b[1].at - a[1].at);
  if (open.length) return { kind: "resume", step: open[0][0] };
  if (!progress.done[INTRO_STEP]) return { kind: "intro", step: INTRO_STEP };
  const part = chosenPart(progressRaw) ?? DEFAULT_PART;
  return { kind: "part", step: PART_FIRST_LESSON[part], part };
}

/** Whether a lesson (not the short CEFRO intro) is finished. */
export function finishedALesson(progressRaw: string | null): boolean {
  return Object.keys(parseProgress(progressRaw).done).some((step) => step !== "intro" && step !== INTRO_STEP);
}

/** Which reminder (if any) this student gets now. Pure. */
/** Days from today (Tashkent) to the exam: null when unknown; negative when it has passed. */
export function daysToExam(examDate: string | null | undefined, now: Date): number | null {
  if (!examDate || !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) return null;
  const today = new Date(now.getTime() + 5 * HOUR).toISOString().slice(0, 10);
  return Math.round((Date.parse(`${examDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / (24 * HOUR));
}

export function planReminder(c: ReminderCandidate, history: ReminderHistory, now: Date): ReminderPlan {
  if (history.stopped) return null;
  if (c.firstScoredAt || finishedALesson(c.lessonProgress)) return null;
  const age = now.getTime() - c.createdAt.getTime();
  const next = nextLesson(c.lessonProgress);
  const sent = history.sentAt.length;
  if (sent === 0) return age >= FIRST_AFTER_MS && age <= FIRST_UNTIL_MS ? { n: 1, next } : null;
  const last = Math.max(...history.sentAt.map((t) => new Date(t).getTime()));
  if (sent === 1) return age >= SECOND_AFTER_MS && age <= SECOND_UNTIL_MS && now.getTime() - last >= SECOND_GAP_MS ? { n: 2, next } : null;
  // Weekly (15 Dec): not after the exam day (the student is done, not lost), not past 8 weeks.
  const days = daysToExam(c.examDate, now);
  if (days !== null && days < 0) return null;
  if (age > WEEKLY_UNTIL_MS || now.getTime() - last < WEEKLY_GAP_MS) return null;
  return { n: sent + 1, next, ...(days !== null ? { examDays: days } : {}) };
}

export function reminderText(plan: NonNullable<ReminderPlan>): string {
  const { next } = plan;
  let body: string;
  if (plan.n >= 3) {
    // The weekly texts take turns: a, (b: days to a known exam), c.
    const [a, c] = REMINDER_COPY.weekly;
    const turns = plan.examDays !== undefined && plan.examDays > 0 ? [a, REMINDER_COPY.examDays(plan.examDays), c] : [a, c];
    body = turns[(plan.n - 3) % turns.length];
  } else {
    body = plan.n === 2 ? REMINDER_COPY.second : next.kind === "resume" ? REMINDER_COPY.resume : next.kind === "intro" ? REMINDER_COPY.intro : REMINDER_COPY.part(next.part);
  }
  return `${body}\n\n${REMINDER_COPY.stopLine}`;
}

async function send(token: string, chatId: string, text: string, url: string): Promise<boolean> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, reply_markup: { inline_keyboard: [[{ text: REMINDER_COPY.button, url }]] } }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** "/stop" in the bot: no more reminders for the account with this Telegram id. True when an account was found. */
export async function stopReminders(db: Db, telegramId: string, now = new Date()): Promise<boolean> {
  const user = await db.select({ id: users.id }).from(users).where(and(eq(users.telegramId, telegramId), isNull(users.mergedIntoUserId))).get();
  if (!user) return false;
  await db.insert(analyticsEvents).values({ id: newId(), name: REMINDERS_STOPPED, source: "server", userId: user.id, occurredAt: now.toISOString() }).run();
  await capturePostHogEvent(user.id, REMINDERS_STOPPED);
  return true;
}

export interface ReminderSummary {
  checked: number;
  sent: number;
  failed: number;
  skipped: "off" | "no-bot" | null;
  /** Comeback reminders ("3 oydan ko‘p" students, about 8 weeks after their pick). */
  comeback?: number;
}

/** "Imtihoningizga qancha qoldi?" → "3 oydan ko‘p": one reminder this long after the pick (Umid, 13 Dec: "Vaqti kelganda sizga eslatib qo‘yaman"). */
export const COMEBACK_AFTER_MS = 56 * 24 * HOUR;

/** Whether this student is due the comeback reminder now. Pure. One message ever; "/stop" ends it too. */
export function dueComeback(progressRaw: string | null, history: { comebackSent: boolean; stopped: boolean }, now: Date): boolean {
  if (history.comebackSent || history.stopped) return false;
  const start = parseProgress(progressRaw).start;
  return start?.exam === "gt3m" && now.getTime() - start.at >= COMEBACK_AFTER_MS;
}

async function sendComebacks(database: Db, token: string, origin: string, now: Date): Promise<number> {
  const rows = await database
    .select({ userId: users.id, telegramId: users.telegramId, lessonProgress: users.lessonProgress })
    .from(users)
    .where(and(eq(users.kind, "registered"), eq(users.role, "student"), isNotNull(users.telegramId), isNull(users.mergedIntoUserId), like(users.lessonProgress, '%"exam":"gt3m"%')))
    .all();
  if (rows.length === 0) return 0;
  const events = await database
    .select({ userId: analyticsEvents.userId, name: analyticsEvents.name })
    .from(analyticsEvents)
    .where(and(inArray(analyticsEvents.name, [REMINDER_COMEBACK_SENT, REMINDERS_STOPPED]), inArray(analyticsEvents.userId, rows.map((r) => r.userId))))
    .all();
  let sent = 0;
  for (const r of rows) {
    const mine = events.filter((e) => e.userId === r.userId);
    if (!dueComeback(r.lessonProgress, { comebackSent: mine.some((e) => e.name === REMINDER_COMEBACK_SENT), stopped: mine.some((e) => e.name === REMINDERS_STOPPED) }, now)) continue;
    const step = nextLesson(r.lessonProgress).step;
    const loginToken = await createReminderLoginToken(database, r.userId, now).catch(() => null);
    const ok = await send(token, r.telegramId!, `${REMINDER_COPY.comeback}\n\n${REMINDER_COPY.stopLine}`, reminderUrl(origin, step, loginToken));
    await database.insert(analyticsEvents).values({ id: newId(), name: REMINDER_COMEBACK_SENT, source: "server", userId: r.userId, properties: { step, ok }, occurredAt: now.toISOString() }).run();
    await capturePostHogEvent(r.userId, REMINDER_SENT, { kind: "comeback", step, ok });
    if (ok) sent += 1;
  }
  return sent;
}

/** The daily job. Safe to call twice: each account gets each message at most once. */
export async function sendDueReminders(now = new Date(), db?: Db): Promise<ReminderSummary> {
  const env = getEnv();
  if (env.TELEGRAM_REMINDERS === "off") return { checked: 0, sent: 0, failed: 0, skipped: "off" };
  const token = env.TELEGRAM_BOT_TOKEN;
  const origin = env.APP_URL;
  if (!token || !origin) return { checked: 0, sent: 0, failed: 0, skipped: "no-bot" };
  const database = db ?? (await getDb());
  const candidates = await database
    .select({ userId: users.id, telegramId: users.telegramId, createdAt: users.createdAt, lessonProgress: users.lessonProgress, firstScoredAt: users.firstScoredAt, examDate: users.examDate })
    .from(users)
    .where(
      and(
        eq(users.kind, "registered"),
        eq(users.role, "student"),
        isNotNull(users.telegramId),
        isNull(users.mergedIntoUserId),
        isNull(users.firstScoredAt),
        gte(users.createdAt, new Date(now.getTime() - WEEKLY_UNTIL_MS)),
        lte(users.createdAt, new Date(now.getTime() - FIRST_AFTER_MS)),
      ),
    )
    .all();
  const summary: ReminderSummary = { checked: candidates.length, sent: 0, failed: 0, skipped: null };
  summary.comeback = await sendComebacks(database, token, origin, now).catch((error: unknown) => {
    logger.error("Telegram comeback reminders failed", { error: error instanceof Error ? error.message : String(error) });
    return 0;
  });
  if (candidates.length === 0) return summary;
  const ids = candidates.map((c) => c.userId);
  const events = await database
    .select({ userId: analyticsEvents.userId, name: analyticsEvents.name, occurredAt: analyticsEvents.occurredAt })
    .from(analyticsEvents)
    .where(and(inArray(analyticsEvents.name, [...REMINDER_EVENTS]), inArray(analyticsEvents.userId, ids)))
    .all();
  for (const c of candidates) {
    const mine = events.filter((e) => e.userId === c.userId);
    const history = { sentAt: mine.filter((e) => e.name === REMINDER_SENT).map((e) => e.occurredAt), stopped: mine.some((e) => e.name === REMINDERS_STOPPED) };
    const plan = planReminder({ ...c, telegramId: c.telegramId! }, history, now);
    if (!plan) continue;
    const loginToken = await createReminderLoginToken(database, c.userId, now).catch(() => null); // no token: the plain lesson link
    const ok = await send(token, c.telegramId!, reminderText(plan), reminderUrl(origin, plan.next.step, loginToken));
    await database
      .insert(analyticsEvents)
      .values({ id: newId(), name: REMINDER_SENT, source: "server", userId: c.userId, properties: { n: plan.n, step: plan.next.step, ok }, occurredAt: now.toISOString() })
      .run();
    // Also in PostHog (owner, 12 Dec): reminder sent → lesson opened from it (?manba=) → lesson finished, per student.
    await capturePostHogEvent(c.userId, REMINDER_SENT, { n: plan.n, step: plan.next.step, kind: plan.next.kind, ok });
    if (ok) summary.sent += 1;
    else summary.failed += 1;
  }
  logger.info("Telegram reminders", { ...summary });
  return summary;
}
