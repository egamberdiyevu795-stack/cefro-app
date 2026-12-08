import "server-only";
import { randomInt } from "node:crypto";
import { and, count, eq, isNotNull, sql } from "drizzle-orm";
import { inviteProgress, REF_ALPHABET, REF_CODE_LENGTH, type InviteProgress } from "@/domain/growth/invites";
import { readAccessSettings } from "@/server/access/access-store";
import { getDb } from "@/server/db/client";
import { accessGrants, users } from "@/server/db/schema";
import { newId } from "@/server/ids";
import { logger } from "@/server/logging/logger";

/** Who the automatic mock is logged as in "Recent changes" (access_grants.granted_by). */
export const INVITE_REWARD_ACTOR = "system:invite";

function randomCode(): string {
  let code = "";
  for (let i = 0; i < REF_CODE_LENGTH; i++) code += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return code;
}

/** This account's personal code, made the first time it is asked for. Null for an account that does not exist. */
export async function ensureRefCode(userId: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.select({ code: users.refCode, kind: users.kind }).from(users).where(eq(users.id, userId)).get();
  if (!row || row.kind !== "registered") return null;
  if (row.code) return row.code;
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    try {
      const done = await db.update(users).set({ refCode: code }).where(and(eq(users.id, userId), sql`${users.refCode} is null`)).run();
      if (done.rowsAffected === 1) return code;
      // Someone else (a second tab) set it first.
      const again = await db.select({ code: users.refCode }).from(users).where(eq(users.id, userId)).get();
      if (again?.code) return again.code;
    } catch {
      // The code collided with another account's (unique index): try another.
    }
  }
  return null;
}

/** Friends of this inviter: signed up, and of them how many had a first answer scored. */
export async function inviteCounts(inviterId: string): Promise<{ signedUp: number; scored: number; rewardsGranted: number }> {
  const db = await getDb();
  const [signedUp, scored, me] = await Promise.all([
    db.select({ n: count() }).from(users).where(eq(users.referredByUserId, inviterId)).get(),
    db.select({ n: count() }).from(users).where(and(eq(users.referredByUserId, inviterId), isNotNull(users.firstScoredAt))).get(),
    db.select({ n: users.inviteRewardsGranted }).from(users).where(eq(users.id, inviterId)).get(),
  ]);
  return { signedUp: signedUp?.n ?? 0, scored: scored?.n ?? 0, rewardsGranted: me?.n ?? 0 };
}

/**
 * Gives the inviter the full mocks they have earned and not yet received (one per N friends who signed up and had a first
 * answer scored). Safe to call at any time and from two places at once: the counter moves only if it still holds the value that
 * was read, so a reward is never paid twice. Returns how many mocks were given now.
 */
export async function settleInviteRewards(inviterId: string, now = new Date()): Promise<number> {
  try {
    const db = await getDb();
    const settings = await readAccessSettings();
    const counts = await inviteCounts(inviterId);
    const progress = inviteProgress(counts, settings.inviteEvery);
    if (progress.rewardsToGive <= 0) return 0;
    const moved = await db
      .update(users)
      .set({ inviteRewardsGranted: progress.rewardsEarned, mocksGranted: sql`${users.mocksGranted} + ${progress.rewardsToGive}` })
      .where(and(eq(users.id, inviterId), eq(users.inviteRewardsGranted, counts.rewardsGranted)))
      .run();
    if (moved.rowsAffected !== 1) return 0;
    await db
      .insert(accessGrants)
      .values({ id: newId(), userId: inviterId, grantedBy: INVITE_REWARD_ACTOR, change: JSON.stringify({ addMocks: progress.rewardsToGive, reason: "invite" }), createdAt: now.toISOString() })
      .run();
    return progress.rewardsToGive;
  } catch (error) {
    logger.error("Could not settle invite rewards", { error });
    return 0;
  }
}

/** For the invite card: the code, the counter, and (after settling) the rewards. Null for a visitor with no account. */
export async function readInviteCard(userId: string): Promise<(InviteProgress & { code: string }) | null> {
  const code = await ensureRefCode(userId);
  if (!code) return null;
  await settleInviteRewards(userId); // catches up an inviter whose friends were counted before the rule changed (N lowered)
  const settings = await readAccessSettings();
  return { code, ...inviteProgress(await inviteCounts(userId), settings.inviteEvery) };
}
