import "server-only";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { authVerifications, telegramLoginRequests } from "@/server/db/schema";
import type { TelegramIdentity } from "@/server/auth/telegram-verify";

/**
 * "Telegram orqali kirish" through the bot (owner, 9 Dec: one tap opens Telegram, Start signs in; no phone number on a web
 * page). The browser asks for a request and gets a cookie; the student opens t.me/<bot>?start=login_<id> and presses Start;
 * the bot's webhook (only Telegram can call it: secret header) records who pressed it; the browser that holds the cookie
 * claims the request once. Someone else's link cannot sign a student in as them: the confirm comes from Telegram, and the
 * claim needs the cookie of the browser that made the request.
 */

export const LOGIN_PAYLOAD_PREFIX = "login_";
export const LOGIN_COOKIE = "cefro_tg_login";
export const LOGIN_TTL_SECONDS = 15 * 60;
/** An open request is reused (a reload) only with at least this long left, unless Start already confirmed it. */
const REUSE_MIN_LEFT_MS = 5 * 60_000;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** A new request: its id (goes into the t.me link) and the browser secret (goes into an HttpOnly cookie only). */
export async function createLoginRequest(db: Db, now = new Date(), nextPath: string | null = null): Promise<{ id: string; browserSecret: string }> {
  const id = randomBytes(16).toString("hex"); // 32 characters: the start payload allows 64 of [A-Za-z0-9_-]
  const browserSecret = randomBytes(32).toString("base64url");
  await db
    .insert(telegramLoginRequests)
    .values({ id, browserHash: sha256(browserSecret), createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + LOGIN_TTL_SECONDS * 1000).toISOString(), nextPath: loginNextPath(nextPath) })
    .run();
  return { id, browserSecret };
}

/**
 * Where the bot's button takes the student after signing in (14 Dec, PostHog: every Telegram sign-up went through the button,
 * landed on /welcome and started the intro again instead of the lesson they had picked). Only a path inside this site; the
 * default "/" and the welcome screen are not kept (the finish page decides those).
 */
export function loginNextPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 300) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\") || value.includes("://") || value.includes("\\")) return null;
  if (value === "/" || value === "/welcome" || value.startsWith("/api/")) return null;
  return value;
}

/** A reload of the sign-in page keeps its request: it may now know where the student is going. */
export async function setLoginNextPath(db: Db, id: string, nextPath: unknown): Promise<void> {
  const next = loginNextPath(nextPath);
  if (next) await db.update(telegramLoginRequests).set({ nextPath: next }).where(eq(telegramLoginRequests.id, id)).run();
}

/** The request id in "/start login_<id>", or null. */
export function loginRequestIdFromStart(text: string): string | null {
  const match = /^\/start(?:@\w+)?\s+login_([0-9a-f]{32})\s*$/.exec(text.trim());
  return match ? match[1] : null;
}

/** The bot saw Start from this Telegram account: record it once, while the request is fresh. True when it was recorded. */
export async function confirmLoginRequest(db: Db, id: string, identity: TelegramIdentity, now = new Date()): Promise<boolean> {
  const row = await db.select().from(telegramLoginRequests).where(eq(telegramLoginRequests.id, id)).get();
  if (!row || row.confirmedAt || row.usedAt || row.expiresAt <= now.toISOString()) return false;
  const result = await db
    .update(telegramLoginRequests)
    .set({ telegramId: identity.id, telegramUsername: identity.username, firstName: identity.firstName, confirmedAt: now.toISOString() })
    .where(and(eq(telegramLoginRequests.id, id), isNull(telegramLoginRequests.confirmedAt)))
    .run();
  return result.rowsAffected === 1;
}

/** Why a claim was refused (14 Dec: logged to PostHog, so a failed Telegram sign-in says which step broke). */
export type ClaimRefusal = "bad_input" | "no_request" | "already_used" | "expired" | "other_browser" | "race";
export type ClaimResult = { state: "pending" } | { state: "invalid"; reason?: ClaimRefusal } | { state: "ok"; identity: TelegramIdentity; nextPath?: string | null };

/** The browser asks "did they press Start?". Ok exactly once, and only with the cookie of the browser that made the request. */
export async function claimLoginRequest(db: Db, id: string, browserSecret: string | null | undefined, now = new Date()): Promise<ClaimResult> {
  if (!/^[0-9a-f]{32}$/.test(id) || !browserSecret) return { state: "invalid", reason: "bad_input" };
  const row = await db.select().from(telegramLoginRequests).where(eq(telegramLoginRequests.id, id)).get();
  if (!row) return { state: "invalid", reason: "no_request" };
  if (row.usedAt) return { state: "invalid", reason: "already_used" };
  if (row.expiresAt <= now.toISOString()) return { state: "invalid", reason: "expired" };
  const given = Buffer.from(sha256(browserSecret));
  if (given.length !== row.browserHash.length || !timingSafeEqual(given, Buffer.from(row.browserHash))) return { state: "invalid", reason: "other_browser" };
  if (!row.confirmedAt || !row.telegramId) return { state: "pending" };
  const result = await db
    .update(telegramLoginRequests)
    .set({ usedAt: now.toISOString() })
    .where(and(eq(telegramLoginRequests.id, id), isNull(telegramLoginRequests.usedAt)))
    .run();
  if (result.rowsAffected !== 1) return { state: "invalid", reason: "race" };
  return { state: "ok", identity: { id: row.telegramId, username: row.telegramUsername, firstName: row.firstName } };
}

/**
 * The fresh, unused request this browser already made (its cookie), so a reload keeps the same t.me link (owner, 13 Dec:
 * ~55 students tapped "Telegram orqali kirish" from Dec 10 to 13 and none got in: a cheap Android phone often reloads the CEFRO
 * tab while the student is in Telegram, and every load used to make a new request, so the Start they pressed was lost).
 */
export async function findOpenLoginRequest(db: Db, browserSecret: string | null | undefined, now = new Date()): Promise<string | null> {
  if (!browserSecret) return null;
  const row = await db
    .select({ id: telegramLoginRequests.id, expiresAt: telegramLoginRequests.expiresAt, confirmedAt: telegramLoginRequests.confirmedAt })
    .from(telegramLoginRequests)
    .where(and(eq(telegramLoginRequests.browserHash, sha256(browserSecret)), isNull(telegramLoginRequests.usedAt)))
    .get();
  if (!row || row.expiresAt <= now.toISOString()) return null;
  // 14 Dec (PostHog: Start reached the bot but the request had expired, so the bot said "old link" and the page never
  // finished): a request not yet confirmed with under 5 minutes left is not handed out again; a fresh one is made.
  if (!row.confirmedAt && new Date(row.expiresAt).getTime() - now.getTime() < REUSE_MIN_LEFT_MS) return null;
  return row.id;
}

/*
 * The bot's "CEFRO’ga kirish" button (13 Dec). After Start, the bot's reply carries a one-time link that finishes the sign-in
 * in whatever browser opens it: the original tab may be gone (reloaded, closed, or CEFRO was open inside Telegram's own
 * browser), and the claim above only works for the browser that made the request. The same model as the reminder links
 * (reminder-login.ts): 32 random bytes, only the SHA-256 is stored (auth_verifications), one use, 15 minutes, and it is sent
 * only to the Telegram account that pressed Start, in its private chat with the bot.
 */
export const LOGIN_FINISH_PREFIX = "telegram-login-finish:";
export const LOGIN_FINISH_PATH = "/api/auth/telegram-bot/finish";
export const loginFinishIdentifier = (token: string) => `${LOGIN_FINISH_PREFIX}${sha256(token)}`;

/** A one-time token for the bot's button, for a request that was just confirmed. */
export async function createLoginFinishToken(db: Db, requestId: string, now = new Date()): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db
    .insert(authVerifications)
    .values({ id: randomUUID(), identifier: loginFinishIdentifier(token), value: requestId, expiresAt: new Date(now.getTime() + LOGIN_TTL_SECONDS * 1000), createdAt: now, updatedAt: now })
    .run();
  return token;
}

/** The button's link. */
export function loginFinishUrl(origin: string, token: string): string {
  return `${origin}${LOGIN_FINISH_PATH}?${new URLSearchParams({ token })}`;
}

/**
 * Finish through the bot's button: the request must be confirmed (Start pressed) and fresh. Used once, like a claim; the
 * token (consumed by the caller) is the proof, in place of the browser cookie. It has its own mark (`finishedAt`, 14 Dec):
 * the button opens in Telegram's own browser, and the browser that made the request (where the student's intro progress is)
 * must still be able to claim it when the student comes back to it.
 */
export async function claimConfirmedLoginRequest(db: Db, id: string, now = new Date()): Promise<ClaimResult> {
  if (!/^[0-9a-f]{32}$/.test(id)) return { state: "invalid" };
  const row = await db.select().from(telegramLoginRequests).where(eq(telegramLoginRequests.id, id)).get();
  if (!row || row.finishedAt || row.expiresAt <= now.toISOString() || !row.confirmedAt || !row.telegramId) return { state: "invalid" };
  const result = await db
    .update(telegramLoginRequests)
    .set({ finishedAt: now.toISOString() })
    .where(and(eq(telegramLoginRequests.id, id), isNull(telegramLoginRequests.finishedAt)))
    .run();
  if (result.rowsAffected !== 1) return { state: "invalid", reason: "race" };
  return { state: "ok", identity: { id: row.telegramId, username: row.telegramUsername, firstName: row.firstName }, nextPath: row.nextPath };
}
