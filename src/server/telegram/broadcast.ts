import "server-only";
import { createHash } from "node:crypto";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { parseProgress } from "@/domain/lessons/progress";
import { capturePostHogEvent } from "@/server/analytics/track";
import { getEnv } from "@/server/config/env";
import { getDb, type Db } from "@/server/db/client";
import { analyticsEvents, users } from "@/server/db/schema";
import { newId } from "@/server/ids";
import { logger } from "@/server/logging/logger";
import { createReminderLoginToken } from "./reminder-login";
import { REMINDERS_STOPPED, REMINDER_COMEBACK_SENT, REMINDER_COPY, REMINDER_SENT, TRIAL_REMINDER_SENT, daysToExam, nextLesson, reminderUrl } from "./reminders";

/*
 * One message from the owner to quiet students, through the CEFRO bot (owner, 21 Dec). Not from his own Telegram account:
 * Telegram logged that account out and deleted the messages after the first bulk send (19 Dec). A bot writing to people who
 * pressed Start is what bots are for.
 *
 * Who gets it ("quiet" students): registered students with Telegram, not test accounts, who
 *   - did not write /stop;
 *   - are at least 2 days old (younger ones still get the lesson reminders);
 *   - did no lesson in the last 3 days (or never started one);
 *   - have no exam date in the past (they are done, not lost);
 *   - got no bot message today (Tashkent day), so the owner's rule "at most 2 a day" holds with the 18:00 reminder;
 *   - got no broadcast in the last 3 days (one owner message at a time), and never this exact text.
 *
 * The owner's text goes word for word, then the approved /stop line, with one "Darsni ochish" button that signs the student in
 * and opens their next lesson. Each send is a row in analytics_events (deleted with the account), like the reminders.
 * Sent in small batches (BATCH) so one request stays inside Vercel's time limit; the admin page calls again until none are left.
 */

export const BROADCAST_SENT = "telegram_broadcast_sent";
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
export const QUIET_FOR_MS = 3 * DAY;
export const MIN_AGE_MS = 2 * DAY;
export const BROADCAST_GAP_MS = 3 * DAY;
export const BATCH = 25;
export const MAX_TEXT = 1500;
const BOT_MESSAGES = [REMINDER_SENT, REMINDER_COMEBACK_SENT, TRIAL_REMINDER_SENT, BROADCAST_SENT];

const uzDay = (t: number) => new Date(t + 5 * HOUR).toISOString().slice(0, 10);

/** A short id for a text, so the same text never reaches one student twice. */
export function broadcastId(text: string): string {
  return createHash("sha256").update(text.trim()).digest("hex").slice(0, 12);
}

/** The student's last lesson activity (a finished lesson or an opened one), in ms, or null. Intros count too. */
export function lastLessonActivity(progressRaw: string | null): number | null {
  const progress = parseProgress(progressRaw);
  const times = [...Object.values(progress.done), ...Object.values(progress.resume).map((r) => r.at)].filter((t) => Number.isFinite(t));
  return times.length ? Math.max(...times) : null;
}

export interface BroadcastCandidate {
  createdAt: Date;
  lessonProgress: string | null;
  examDate: string | null;
}

export interface BroadcastHistory {
  stopped: boolean;
  /** Every earlier bot message to this student: event name, time, and for broadcasts the text id. */
  messages: { name: string; at: number; id?: string }[];
}

/** Whether this student gets broadcast `id` now. Pure. */
export function inBroadcastAudience(c: BroadcastCandidate, history: BroadcastHistory, id: string, now: Date): boolean {
  const t = now.getTime();
  if (history.stopped) return false;
  if (t - c.createdAt.getTime() < MIN_AGE_MS) return false;
  const last = lastLessonActivity(c.lessonProgress);
  if (last !== null && t - last < QUIET_FOR_MS) return false;
  const days = daysToExam(c.examDate, now);
  if (days !== null && days < 0) return false;
  const today = uzDay(t);
  if (history.messages.some((m) => uzDay(m.at) === today)) return false;
  const broadcasts = history.messages.filter((m) => m.name === BROADCAST_SENT);
  if (broadcasts.some((m) => m.id === id)) return false;
  if (broadcasts.some((m) => t - m.at < BROADCAST_GAP_MS)) return false;
  return true;
}

export function broadcastText(text: string): string {
  return `${text.trim()}\n\n${REMINDER_COPY.stopLine}`;
}

/** The problem with a text, or null when it can be sent. */
export function textProblem(text: unknown): string | null {
  if (typeof text !== "string" || text.trim().length === 0) return "empty";
  if (text.trim().length > MAX_TEXT) return "too-long";
  return null;
}

type Row = { userId: string; telegramId: string; createdAt: Date; lessonProgress: string | null; examDate: string | null };

async function audience(database: Db, id: string, now: Date): Promise<Row[]> {
  const rows = await database
    .select({ userId: users.id, telegramId: users.telegramId, email: users.email, createdAt: users.createdAt, lessonProgress: users.lessonProgress, examDate: users.examDate })
    .from(users)
    .where(and(eq(users.kind, "registered"), eq(users.role, "student"), isNotNull(users.telegramId), isNull(users.mergedIntoUserId)))
    .all();
  const candidates = rows.filter((r) => !/@example\.com$/i.test(r.email ?? ""));
  if (candidates.length === 0) return [];
  const events = await database
    .select({ userId: analyticsEvents.userId, name: analyticsEvents.name, occurredAt: analyticsEvents.occurredAt, properties: analyticsEvents.properties })
    .from(analyticsEvents)
    .where(
      and(
        inArray(analyticsEvents.name, [...BOT_MESSAGES, REMINDERS_STOPPED]),
        inArray(analyticsEvents.userId, candidates.map((c) => c.userId)),
      ),
    )
    .all();
  return candidates
    .filter((c) => {
      const mine = events.filter((e) => e.userId === c.userId);
      const history: BroadcastHistory = {
        stopped: mine.some((e) => e.name === REMINDERS_STOPPED),
        messages: mine
          .filter((e) => e.name !== REMINDERS_STOPPED)
          .map((e) => ({ name: e.name, at: Date.parse(String(e.occurredAt)), id: (e.properties as { id?: string } | null)?.id })),
      };
      return inBroadcastAudience(c, history, id, now);
    })
    .map((c) => ({ userId: c.userId, telegramId: c.telegramId!, createdAt: c.createdAt, lessonProgress: c.lessonProgress, examDate: c.examDate }));
}

/** How many students the text would reach now. */
export async function broadcastAudienceSize(text: string, now = new Date(), db?: Db): Promise<number> {
  return (await audience(db ?? (await getDb()), broadcastId(text), now)).length;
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

export type BroadcastResult =
  | { mode: "test"; ok: boolean }
  | { mode: "send"; sent: number; failed: number; remaining: number }
  | { mode: "skipped"; reason: "no-bot" | "no-admin-chat" };

/**
 * `test`: the message, with its button, to the owner's admin chat only. `send`: one batch to the audience; call again while
 * `remaining` > 0. Safe to call twice: a student who got this text is left out.
 */
export async function sendBroadcast(text: string, mode: "test" | "send", now = new Date(), db?: Db): Promise<BroadcastResult> {
  const env = getEnv();
  const token = env.TELEGRAM_BOT_TOKEN;
  const origin = env.APP_URL;
  if (!token || !origin) return { mode: "skipped", reason: "no-bot" };
  const body = broadcastText(text);
  if (mode === "test") {
    if (!env.TELEGRAM_ADMIN_CHAT_ID) return { mode: "skipped", reason: "no-admin-chat" };
    return { mode: "test", ok: await send(token, env.TELEGRAM_ADMIN_CHAT_ID, body, `${origin}/dashboard`) };
  }
  const database = db ?? (await getDb());
  const id = broadcastId(text);
  const everyone = await audience(database, id, now);
  const batch = everyone.slice(0, BATCH);
  let sent = 0;
  let failed = 0;
  for (const r of batch) {
    const step = nextLesson(r.lessonProgress).step;
    const loginToken = await createReminderLoginToken(database, r.userId, now).catch(() => null);
    const ok = await send(token, r.telegramId, body, reminderUrl(origin, step, loginToken));
    // A failed send (never pressed Start, or blocked the bot) is recorded too, so nobody is tried again and again.
    await database.insert(analyticsEvents).values({ id: newId(), name: BROADCAST_SENT, source: "server", userId: r.userId, properties: { id, step, ok }, occurredAt: now.toISOString() }).run();
    await capturePostHogEvent(r.userId, BROADCAST_SENT, { id, step, ok });
    if (ok) sent += 1;
    else failed += 1;
  }
  const result = { mode: "send" as const, sent, failed, remaining: everyone.length - batch.length };
  logger.info("Telegram broadcast", { id, ...result });
  return result;
}
