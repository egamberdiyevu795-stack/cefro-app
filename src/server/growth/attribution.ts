import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { parseAttribution, type Attribution } from "@/domain/growth/attribution";
import { getDb } from "@/server/db/client";
import { shareLinks, users } from "@/server/db/schema";
import { logger } from "@/server/logging/logger";

/**
 * Remembers, once, where a new account came from (domain/growth/attribution.ts). Called after a successful sign-up with the
 * visitor's cookie value. Everything in it is untrusted: the share link must exist, the inviter must be another real account,
 * and the UTM tags are cleaned. Never throws (a failure here must not fail a sign-up) and never overwrites an earlier record.
 */
export async function recordSignupAttribution(userId: string, rawCookie: string | null | undefined): Promise<Attribution | undefined> {
  const attribution = parseAttribution(rawCookie);
  if (!attribution) return undefined;
  try {
    const db = await getDb();
    const link = attribution.link ? await db.select({ id: shareLinks.id }).from(shareLinks).where(eq(shareLinks.slug, attribution.link)).get() : undefined;
    const inviter = attribution.ref ? await db.select({ id: users.id, kind: users.kind }).from(users).where(eq(users.refCode, attribution.ref)).get() : undefined;
    const referredBy = inviter && inviter.kind === "registered" && inviter.id !== userId ? inviter.id : null;
    await db
      .update(users)
      .set({
        signupLinkId: link?.id ?? null,
        referredByUserId: referredBy,
        signupUtm: attribution.utm ? JSON.stringify(attribution.utm) : null,
      })
      // Only the first record counts: an account that already has one (or a second sign-in) is left alone.
      .where(and(eq(users.id, userId), isNull(users.signupLinkId), isNull(users.referredByUserId), isNull(users.signupUtm)))
      .run();
    return attribution;
  } catch (error) {
    logger.error("Could not record where an account came from", { error });
    return undefined;
  }
}
