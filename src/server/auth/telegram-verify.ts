import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Checks the data the Telegram Login Widget hands the browser (https://core.telegram.org/widgets/login#checking-authorization):
 * the hash is HMAC-SHA256 of the sorted "key=value" lines, keyed with SHA-256 of the bot token. Only Telegram (holding the bot
 * token) can make it, so a valid hash proves the person controls that Telegram account. `auth_date` must be recent, so an old
 * captured login cannot be replayed later. Node's own crypto; nothing hand-made.
 */
export interface TelegramIdentity {
  id: string;
  username: string | null;
  firstName: string | null;
}

/** A day: a login older than this is refused. */
export const TELEGRAM_LOGIN_MAX_AGE_SECONDS = 24 * 60 * 60;

const FIELDS = ["id", "first_name", "last_name", "username", "photo_url", "auth_date"] as const;

export function verifyTelegramLogin(
  data: unknown,
  botToken: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): { ok: true; identity: TelegramIdentity } | { ok: false; reason: "invalid" | "expired" } {
  if (!data || typeof data !== "object" || !botToken) return { ok: false, reason: "invalid" };
  const d = data as Record<string, unknown>;
  const hash = typeof d.hash === "string" ? d.hash : "";
  if (!/^[0-9a-f]{64}$/.test(hash)) return { ok: false, reason: "invalid" };
  const lines: string[] = [];
  for (const key of FIELDS) {
    const value = d[key];
    if (value === undefined || value === null || value === "") continue;
    if (typeof value !== "string" && typeof value !== "number") return { ok: false, reason: "invalid" };
    lines.push(`${key}=${value}`);
  }
  const secret = createHash("sha256").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(lines.sort().join("\n")).digest();
  const given = Buffer.from(hash, "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: "invalid" };
  const id = String(d.id ?? "");
  const authDate = Number(d.auth_date);
  if (!/^\d{1,20}$/.test(id) || !Number.isFinite(authDate)) return { ok: false, reason: "invalid" };
  if (nowSeconds - authDate > TELEGRAM_LOGIN_MAX_AGE_SECONDS || authDate - nowSeconds > 300) return { ok: false, reason: "expired" };
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 64) : null);
  return { ok: true, identity: { id, username: text(d.username), firstName: text(d.first_name) } };
}

/** The placeholder email of a Telegram-only account: the auth library needs one; `.invalid` can never receive mail. */
export function telegramEmail(id: string): string {
  return `telegram-${id}@telegram.invalid`;
}
