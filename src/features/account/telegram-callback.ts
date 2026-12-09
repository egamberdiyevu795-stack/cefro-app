/**
 * Shared by the Telegram button and /telegram/callback (client code; no secrets here). The widget appends the signed login
 * fields to the callback address; the callback page checks `state`, then posts the fields to /api/auth/sign-in/telegram, where
 * the signature is verified with the bot token.
 */
import { safeNextPath } from "./safe-next";

export const TELEGRAM_STATE_KEY = "cefro.telegramState";

/** The fields the Login Widget signs (server/auth/telegram-verify.ts checks the same list). */
export const TELEGRAM_FIELDS = ["id", "first_name", "last_name", "username", "photo_url", "auth_date", "hash"] as const;

export function telegramCallbackUrl(origin: string, next: string, state: string): string {
  const url = new URL("/telegram/callback", origin);
  url.searchParams.set("next", safeNextPath(next));
  url.searchParams.set("state", state);
  return url.toString();
}

export type TelegramCallback =
  | { ok: true; login: Record<string, string>; next: string }
  | { ok: false; next: string };

/** Reads the callback address: the login fields, where to go after, and whether `state` matches this browser's button. */
export function readTelegramCallback(search: string, storedState: string | null): TelegramCallback {
  const params = new URLSearchParams(search);
  const next = safeNextPath(params.get("next"));
  const state = params.get("state");
  if (!storedState || !state || state !== storedState) return { ok: false, next };
  const login: Record<string, string> = {};
  for (const key of TELEGRAM_FIELDS) {
    const value = params.get(key);
    if (value) login[key] = value;
  }
  if (!login.id || !login.hash || !login.auth_date) return { ok: false, next };
  return { ok: true, login, next };
}
