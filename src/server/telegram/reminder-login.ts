import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Db } from "@/server/db/client";
import { authVerifications } from "@/server/db/schema";

/*
 * One-tap sign-in from a Telegram reminder (owner, 12 Dec). The reminder's button opens Telegram's own browser, where the
 * student is usually NOT signed in (they signed up in Chrome or Safari), so the button used to land them on the intro as a
 * stranger. Now each reminder carries a one-time link: /api/auth/reminder-login?token=…&step=<lesson>.
 *
 * - The token is 32 random bytes; only its SHA-256 is stored (auth_verifications, like a password-reset link), so a database
 *   leak gives no working links.
 * - One use: the auth library deletes the row atomically when it is used. Expires after 3 days.
 * - Only for the account the bot wrote to, in that student's private chat with the bot.
 * - A browser already signed in to another account stays on that account (the link never switches accounts).
 * - Used, expired or unknown: no error page; the student lands on the lesson and can sign in there as usual.
 */

/** Added to the lesson link a reminder opens, so PostHog page views show which lesson opens came from a reminder. */
export const REMINDER_SOURCE = "telegram-eslatma";
export const REMINDER_LOGIN_PREFIX = "reminder-login:";
export const REMINDER_LOGIN_TTL_MS = 3 * 24 * 60 * 60 * 1000;
export const REMINDER_LOGIN_PATH = "/api/auth/reminder-login";

export const reminderLoginIdentifier = (token: string) => `${REMINDER_LOGIN_PREFIX}${createHash("sha256").update(token).digest("hex")}`;

/** Lesson steps look like "speaking-intro" or "part-1-2-lesson-0": anything else goes Home (no open redirect). */
export function safeLessonPath(step: string | null | undefined): string {
  return step && /^[a-z0-9][a-z0-9-]{0,63}$/.test(step) ? `/learn/${step}` : "/";
}

/** A one-time sign-in token for this account; the caller puts it in the reminder's button link. */
export async function createReminderLoginToken(db: Db, userId: string, now = new Date()): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db
    .insert(authVerifications)
    .values({ id: randomUUID(), identifier: reminderLoginIdentifier(token), value: userId, expiresAt: new Date(now.getTime() + REMINDER_LOGIN_TTL_MS), createdAt: now, updatedAt: now })
    .run();
  return token;
}
