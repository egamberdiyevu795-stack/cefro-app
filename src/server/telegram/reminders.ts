import "server-only";
import { and, eq, gte, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import { parseProgress } from "@/domain/lessons/progress";
import { getEnv } from "@/server/config/env";
import { getDb, type Db } from "@/server/db/client";
import { analyticsEvents, users } from "@/server/db/schema";
import { newId } from "@/server/ids";
import { logger } from "@/server/logging/logger";

/*
 * Lesson reminders through the CEFRO bot (11 Dec: 71% of new accounts never opened a lesson). Once a day (vercel.json cron,
 * 13:00 UTC = 18:00 Tashkent) the bot writes to a student who signed in with Telegram and has not finished a lesson yet:
 *   1st message: at least 20 hours after sign-up (an account up to 7 days old);
 *   2nd and last: at least 3 days after sign-up and 44 hours after the 1st, if still no lesson is finished.
 * Never more than 2 messages to one account, ever. "/stop" to the bot ends them for good. Nothing is stored in a new table:
 * each message and each "/stop" is a row in `analytics_events` (deleted with the account). A failed send (the student never
 * pressed Start in the bot, or blocked it) counts as sent, so nobody is tried again and again.
 */

export const REMINDER_SENT = "telegram_reminder_sent";
export const REMINDERS_STOPPED = "telegram_reminders_stopped";
/** Server bookkeeping, not a student's activity: left out of "active today" (server/growth/overview.ts). */
export const REMINDER_EVENTS = [REMINDER_SENT, REMINDERS_STOPPED] as const;

const HOUR = 60 * 60 * 1000;
export const FIRST_AFTER_MS = 20 * HOUR;
export const FIRST_UNTIL_MS = 7 * 24 * HOUR;
export const SECOND_AFTER_MS = 68 * HOUR; // "3 days" for a daily job that runs at a fixed hour
export const SECOND_GAP_MS = 44 * HOUR;
export const SECOND_UNTIL_MS = 10 * 24 * HOUR;
/** Where a student with no lesson opened starts (the new student's Home button, PR #87). */
export const FIRST_LESSON = "part-1-2-lesson-0";

// DRAFT (Claude, 11 Dec), waiting for the owner's approval word for word.
export const REMINDER_COPY = {
  firstNew: "Salom! CEFRO’da hisob ochdingiz, lekin birinchi darsni hali boshlamadingiz. Birinchi dars atigi 1 daqiqa: Part 1.2 nima ekanini ko‘rasiz. Darslar bepul.",
  firstResume: "Salom! CEFRO’dagi darsingiz yarmida qoldi. To‘xtagan joyingizdan davom eting, hammasi saqlangan.",
  second: "Imtihongacha har bir kun muhim. Bugun 10 daqiqa ajrating: bitta dars, bitta kuchli javob. Bu oxirgi eslatma.",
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
}

export interface ReminderHistory {
  sentAt: string[]; // ISO times of earlier reminders, any order
  stopped: boolean;
}

export type ReminderPlan = { n: 1 | 2; step: string; resume: boolean } | null;

/** The lesson to link: the unfinished one opened most recently, else the first lesson. */
export function nextLesson(progressRaw: string | null): { step: string; resume: boolean } {
  const progress = parseProgress(progressRaw);
  const open = Object.entries(progress.resume)
    .filter(([step]) => step !== "intro" && !progress.done[step])
    .sort((a, b) => b[1].at - a[1].at);
  return open.length ? { step: open[0][0], resume: true } : { step: FIRST_LESSON, resume: false };
}

/** Whether a lesson (not the short CEFRO intro) is finished. */
export function finishedALesson(progressRaw: string | null): boolean {
  return Object.keys(parseProgress(progressRaw).done).some((step) => step !== "intro");
}

/** Which reminder (if any) this student gets now. Pure. */
export function planReminder(c: ReminderCandidate, history: ReminderHistory, now: Date): ReminderPlan {
  if (history.stopped || history.sentAt.length >= 2) return null;
  if (c.firstScoredAt || finishedALesson(c.lessonProgress)) return null;
  const age = now.getTime() - c.createdAt.getTime();
  const { step, resume } = nextLesson(c.lessonProgress);
  if (history.sentAt.length === 0) return age >= FIRST_AFTER_MS && age <= FIRST_UNTIL_MS ? { n: 1, step, resume } : null;
  const last = Math.max(...history.sentAt.map((t) => new Date(t).getTime()));
  if (age >= SECOND_AFTER_MS && age <= SECOND_UNTIL_MS && now.getTime() - last >= SECOND_GAP_MS) return { n: 2, step, resume };
  return null;
}

export function reminderText(plan: NonNullable<ReminderPlan>): string {
  const body = plan.n === 2 ? REMINDER_COPY.second : plan.resume ? REMINDER_COPY.firstResume : REMINDER_COPY.firstNew;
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
  return true;
}

export interface ReminderSummary {
  checked: number;
  sent: number;
  failed: number;
  skipped: "off" | "no-bot" | null;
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
    .select({ userId: users.id, telegramId: users.telegramId, createdAt: users.createdAt, lessonProgress: users.lessonProgress, firstScoredAt: users.firstScoredAt })
    .from(users)
    .where(
      and(
        eq(users.kind, "registered"),
        eq(users.role, "student"),
        isNotNull(users.telegramId),
        isNull(users.mergedIntoUserId),
        isNull(users.firstScoredAt),
        gte(users.createdAt, new Date(now.getTime() - SECOND_UNTIL_MS)),
        lte(users.createdAt, new Date(now.getTime() - FIRST_AFTER_MS)),
      ),
    )
    .all();
  const summary: ReminderSummary = { checked: candidates.length, sent: 0, failed: 0, skipped: null };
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
    const ok = await send(token, c.telegramId!, reminderText(plan), `${origin}/learn/${plan.step}`);
    await database
      .insert(analyticsEvents)
      .values({ id: newId(), name: REMINDER_SENT, source: "server", userId: c.userId, properties: { n: plan.n, step: plan.step, ok }, occurredAt: now.toISOString() })
      .run();
    if (ok) summary.sent += 1;
    else summary.failed += 1;
  }
  logger.info("Telegram reminders", { ...summary });
  return summary;
}
