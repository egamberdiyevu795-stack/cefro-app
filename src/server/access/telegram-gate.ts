import "server-only";
import { eq } from "drizzle-orm";
import { ALWAYS_OPEN_LESSONS } from "@/domain/plan";
import { adminRoleOf } from "@/server/access/admin";
import { telegramBotName } from "@/server/auth/telegram-plugin";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";

/*
 * Telegram is required for lessons (owner, 13 Dec): in Uzbekistan students do not read email, and only a Telegram account can
 * get reminders, results and the owner's replies. The first lessons ("Speakingga tanishtiruv" and the CEFRO intro,
 * ALWAYS_OPEN_LESSONS) stay open to everyone; from the next lesson on:
 *  - a visitor without an account signs in with Telegram (their practice so far is merged into the new account);
 *  - an email account links Telegram once (the same /telegram page links it to the signed-in account).
 * Never asked of admins or accounts given unlimited access (teachers). Off while Telegram login is off (tests, Preview).
 *
 * Umid, 28 Dec: a visitor may try every part before opening an account: lessons 0 and 1 of each part (GUEST_LESSONS) are open
 * to everyone; the account (or Telegram) is asked for at the second lesson, an AI check or a mock.
 */
export const GUEST_LESSONS: ReadonlySet<string> = new Set(
  ["part-1-1", "part-1-2", "part-2", "part-3"].flatMap((part) => [`${part}-lesson-0`, `${part}-lesson-1`]),
);

/** Must this person connect Telegram before opening `step`? */
export async function telegramRequiredFor(userId: string | null, step: string): Promise<boolean> {
  if (ALWAYS_OPEN_LESSONS.has(step) || GUEST_LESSONS.has(step) || !telegramBotName()) return false;
  if (!userId) return true;
  const row = await (await getDb())
    .select({ kind: users.kind, telegramId: users.telegramId, unlimited: users.mocksUnlimited })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  if (!row || row.kind !== "registered") return true;
  if (row.telegramId || row.unlimited) return false;
  return (await adminRoleOf(userId)) === null;
}

/** The page that asks for it, coming back to the lesson afterwards. */
export function telegramGateHref(step: string): string {
  return `/telegram?sabab=darslar&next=${encodeURIComponent(`/learn/${step}`)}`;
}
