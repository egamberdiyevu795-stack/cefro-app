import "server-only";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { LESSONS_FREE } from "@/config/pricing";
import { parseProgress } from "@/domain/lessons/progress";
import { trialDays, trialEndsAt } from "@/domain/plan";
import { capturePostHogEvent } from "@/server/analytics/track";
import { getEnv } from "@/server/config/env";
import { getDb, type Db } from "@/server/db/client";
import { analyticsEvents, users } from "@/server/db/schema";
import { newId } from "@/server/ids";
import { logger } from "@/server/logging/logger";
import { createReminderLoginToken } from "./reminder-login";
import { INTRO_STEP, REMINDERS_STOPPED, REMINDER_COPY, REMINDER_SOURCE, TRIAL_REMINDER_SENT, nextLesson, reminderUrl } from "./reminders";

/*
 * "Your free trial ends" through the bot (owner, 15 Dec). Once a day at 08:00 Tashkent (vercel.json cron, 03:05 UTC):
 *   2 days before the trial's last day, to an ACTIVE student (finished a lesson in the last 7 days): days-left message;
 *   on the last day, to every student: active and inactive get different texts.
 * Students with a paid plan, teachers, test accounts and those who wrote /stop get nothing. Each message at most once
 * per account (a row in analytics_events, like the lesson reminders).
 */

export { TRIAL_REMINDER_SENT };
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
export const ACTIVE_WITHIN_MS = 7 * DAY;

// Approved by Umid, 15 Dec (3a with the second button he asked for).
export const TRIAL_COPY = {
  twoDays: (lessons: number) =>
    `Bepul sinovingiz tugashiga 2 kun qoldi⏳ Shu paytgacha ${lessons} ta dars qildingiz, zo‘r ketyapsiz!🔥 Darslar yopilib qolmasin desangiz: 30 kun — 19 000 so‘m, ichida 2 ta mock ham bor😉`,
  lastDayActive: "Bugun bepul sinovning oxirgi kuni😨 Ertadan darslar yopiladi, lekin progressingiz saqlanib qoladi. Davom etamizmi, oliy janoblari?🤓",
  lastDayQuiet: "Bepul sinovingiz bugun tugaydi⏳ Bugun hamma darslar hali ochiq. Hech bo‘lmasa bittasini ko‘rib qo‘ying, imtihonda kerak bo‘ladi!💪",
  continueButton: "Darsni bepul davom ettirish",
  pricesButton: "Narxlarni ko‘rish",
} as const;

export type TrialReminderKind = "two-days" | "last-day-active" | "last-day-quiet";

const uzDay = (t: number) => new Date(t + 5 * HOUR).toISOString().slice(0, 10);

/** Lessons finished (the two intros do not count). */
export function lessonsDone(progressRaw: string | null): number[] {
  const done = parseProgress(progressRaw).done;
  return Object.entries(done)
    .filter(([step]) => step !== INTRO_STEP && step !== "intro")
    .map(([, at]) => at);
}

/** Which trial message (if any) this student gets today. Pure. */
export function planTrialReminder(
  s: { createdAt: Date; planUntil: string | null; lessonProgress: string | null },
  history: { sent: TrialReminderKind[]; stopped: boolean },
  now: Date,
): { kind: TrialReminderKind; lessons: number } | null {
  if (history.stopped) return null;
  if (s.planUntil && Date.parse(s.planUntil) > now.getTime()) return null;
  const end = trialEndsAt(s.createdAt);
  if (end.getTime() <= now.getTime()) return null;
  const done = lessonsDone(s.lessonProgress);
  const active = done.some((at) => now.getTime() - at <= ACTIVE_WITHIN_MS);
  const today = uzDay(now.getTime());
  const endDay = uzDay(end.getTime());
  if (endDay === today) {
    const kind = active ? "last-day-active" : "last-day-quiet";
    return history.sent.some((k) => k.startsWith("last-day")) ? null : { kind, lessons: done.length };
  }
  // A 3-day trial (owner, 20 Dec) gets no "2 days left": it would land on day 1, next to the next-day lesson reminder.
  if (trialDays(s.createdAt) < 5) return null;
  if (endDay === uzDay(now.getTime() + 2 * DAY) && active && !history.sent.includes("two-days")) return { kind: "two-days", lessons: done.length };
  return null;
}

export function trialReminderText(plan: { kind: TrialReminderKind; lessons: number }): string {
  const body = plan.kind === "two-days" ? TRIAL_COPY.twoDays(plan.lessons) : plan.kind === "last-day-active" ? TRIAL_COPY.lastDayActive : TRIAL_COPY.lastDayQuiet;
  return `${body}\n\n${REMINDER_COPY.stopLine}`;
}

/** The buttons: the lesson to continue, and (for an active student) the prices. */
export function trialButtons(kind: TrialReminderKind, lessonUrl: string, origin: string): { text: string; url: string }[][] {
  if (kind === "last-day-quiet") return [[{ text: REMINDER_COPY.button, url: lessonUrl }]];
  return [[{ text: TRIAL_COPY.continueButton, url: lessonUrl }], [{ text: TRIAL_COPY.pricesButton, url: `${origin}/pricing?manba=sinov-bot` }]];
}

async function send(token: string, chatId: string, text: string, keyboard: { text: string; url: string }[][]): Promise<boolean> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, reply_markup: { inline_keyboard: keyboard } }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** The daily job. Safe to run twice a day: each message goes once per account. */
export async function sendTrialReminders(now = new Date(), db?: Db, lessonsFree: boolean = LESSONS_FREE): Promise<{ checked: number; sent: number; failed: number; skipped: string | null }> {
  // Nothing ends while the lessons are free for everyone (owner, 23 Dec): the texts would not be true.
  if (lessonsFree) return { checked: 0, sent: 0, failed: 0, skipped: "lessons-free" };
  const env = getEnv();
  if (env.TELEGRAM_REMINDERS === "off") return { checked: 0, sent: 0, failed: 0, skipped: "off" };
  const token = env.TELEGRAM_BOT_TOKEN;
  const origin = env.APP_URL;
  if (!token || !origin) return { checked: 0, sent: 0, failed: 0, skipped: "no-bot" };
  const database = db ?? (await getDb());
  const rows = await database
    .select({ userId: users.id, telegramId: users.telegramId, email: users.email, createdAt: users.createdAt, planUntil: users.planUntil, lessonProgress: users.lessonProgress })
    .from(users)
    .where(and(eq(users.kind, "registered"), eq(users.role, "student"), isNotNull(users.telegramId), isNull(users.mergedIntoUserId)))
    .all();
  const candidates = rows.filter((r) => !/@example\.com$/i.test(r.email ?? ""));
  const summary = { checked: candidates.length, sent: 0, failed: 0, skipped: null as string | null };
  if (candidates.length === 0) return summary;
  const events = await database
    .select({ userId: analyticsEvents.userId, name: analyticsEvents.name, properties: analyticsEvents.properties })
    .from(analyticsEvents)
    .where(and(inArray(analyticsEvents.name, [TRIAL_REMINDER_SENT, REMINDERS_STOPPED]), inArray(analyticsEvents.userId, candidates.map((c) => c.userId))))
    .all();
  for (const c of candidates) {
    const mine = events.filter((e) => e.userId === c.userId);
    const sent = mine.filter((e) => e.name === TRIAL_REMINDER_SENT).map((e) => (e.properties as { kind?: TrialReminderKind } | null)?.kind).filter((k): k is TrialReminderKind => Boolean(k));
    const plan = planTrialReminder(c, { sent, stopped: mine.some((e) => e.name === REMINDERS_STOPPED) }, now);
    if (!plan) continue;
    const step = nextLesson(c.lessonProgress).step;
    const loginToken = await createReminderLoginToken(database, c.userId, now).catch(() => null);
    const ok = await send(token, c.telegramId!, trialReminderText(plan), trialButtons(plan.kind, reminderUrl(origin, step, loginToken), origin));
    await database.insert(analyticsEvents).values({ id: newId(), name: TRIAL_REMINDER_SENT, source: "server", userId: c.userId, properties: { kind: plan.kind, step, ok }, occurredAt: now.toISOString() }).run();
    await capturePostHogEvent(c.userId, TRIAL_REMINDER_SENT, { kind: plan.kind, step, ok, manba: REMINDER_SOURCE });
    if (ok) summary.sent += 1;
    else summary.failed += 1;
  }
  logger.info("Telegram trial reminders", { ...summary });
  return summary;
}
