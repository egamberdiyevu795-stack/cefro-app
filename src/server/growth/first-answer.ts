import "server-only";
import { and, eq, isNull, ne } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { speakingAttempts, users } from "@/server/db/schema";
import { trackServerEvent } from "@/server/analytics/track";
import { settleInviteRewards } from "./invites";
import { logger } from "@/server/logging/logger";

/**
 * A student's first scored answer: stamps `users.first_scored_at` once, and then pays the inviter if the rule is met now (N
 * friends who signed up AND had a first answer scored). Called after an attempt is stored as completed. Never throws.
 * Returns true only the one time the stamp was set.
 */
export async function recordFirstScoredAnswer(userId: string, attemptId: string, now = new Date()): Promise<boolean> {
  try {
    const db = await getDb();
    const done = await db.update(users).set({ firstScoredAt: now.toISOString() }).where(and(eq(users.id, userId), isNull(users.firstScoredAt))).run();
    if (done.rowsAffected !== 1) return false;
    const row = await db.select({ inviter: users.referredByUserId, link: users.signupLinkId }).from(users).where(eq(users.id, userId)).get();
    const attemptRow = await db.select({ sessionId: speakingAttempts.sessionId }).from(speakingAttempts).where(eq(speakingAttempts.id, attemptId)).get();
    await trackServerEvent({ name: "first_scored_answer", userId, attemptId, sessionId: attemptRow?.sessionId ?? null, properties: { invited: Boolean(row?.inviter), shareLink: Boolean(row?.link) } });
    if (row?.inviter) await settleInviteRewards(row.inviter, now);
    return true;
  } catch (error) {
    logger.error("Could not record a first scored answer", { error, attemptId });
    return false;
  }
}

/** Is this the account's first scored (completed) answer? Drives the honesty card on the result page. */
export async function isFirstScoredAttempt(userId: string, attemptId: string): Promise<boolean> {
  const db = await getDb();
  const first = await db
    .select({ id: speakingAttempts.id })
    .from(speakingAttempts)
    .where(and(eq(speakingAttempts.userId, userId), eq(speakingAttempts.status, "completed")))
    .orderBy(speakingAttempts.completedAt, speakingAttempts.createdAt)
    .limit(1)
    .get();
  return first?.id === attemptId;
}

/**
 * Should the honesty card go under this result? Yes when it is the account's first scored answer: this attempt is the earliest
 * completed one, or it is still being scored and nothing else of this account has been scored yet (the card then waits for the
 * score). A failed attempt never is.
 */
export async function isHonestyCandidate(userId: string, attemptId: string, status: string): Promise<boolean> {
  if (status === "failed") return false;
  if (status === "completed") return isFirstScoredAttempt(userId, attemptId);
  const db = await getDb();
  const other = await db
    .select({ id: speakingAttempts.id })
    .from(speakingAttempts)
    .where(and(eq(speakingAttempts.userId, userId), eq(speakingAttempts.status, "completed"), ne(speakingAttempts.id, attemptId)))
    .limit(1)
    .get();
  return !other;
}
