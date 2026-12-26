import "server-only";
import { headers } from "next/headers";
import { getAuth } from "@/server/auth/auth";

/** How long after signing in a Telegram account may still be deleted without signing in once more. */
export const FRESH_SIGN_IN_MS = 10 * 60_000;

/**
 * Did this browser sign in moments ago? A Telegram account has no password to ask for before deleting, so a new Telegram
 * sign-in stands in for it: someone holding an unlocked phone, or an old session, cannot delete the account. Only the
 * session's own creation time counts; using the app does not renew it.
 */
export async function signedInJustNow(now = new Date()): Promise<boolean> {
  const session = await (await getAuth()).api.getSession({ headers: await headers() });
  if (!session) return false;
  const age = now.getTime() - new Date(session.session.createdAt).getTime();
  return age <= FRESH_SIGN_IN_MS;
}
