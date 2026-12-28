import "server-only";
import { and, eq, like, sql } from "drizzle-orm";
import { PLAN, type PricingPlan } from "@/config/pricing";
import { normaliseUserCode } from "@/domain/credits";
import { extendPlan, lessonAccess, type LessonAccess } from "@/domain/plan";
import { accessLimitsOn } from "@/server/access/access-store";
import { adminRoleOf } from "@/server/access/admin";
import { getDb } from "@/server/db/client";
import { accessGrants, users } from "@/server/db/schema";
import { newId } from "@/server/ids";

/*
 * The plan and the free trial on the server (domain/plan.ts has the rules, config/pricing.ts the numbers). Lessons lock
 * when the free days are over and no plan runs; the owner approves a payment in the Telegram bot (server/telegram/bot.ts),
 * which calls `grantPlanByUserCode`. Nothing here deletes or rewrites a student's work: only `plan_until` and the mock
 * balance change, and every grant is logged in `access_grants` like an admin-panel change.
 */

const toDate = (iso: string | null | undefined): Date | null => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t) : null;
};

/** Where this account stands: free days, a plan, locked, or open (limits off, admin, unlimited mocks). */
export async function lessonAccessFor(userId: string | null, now = new Date()): Promise<LessonAccess> {
  if (!accessLimitsOn() || !userId) return { kind: "open" };
  const row = await (await getDb())
    .select({ kind: users.kind, createdAt: users.createdAt, planUntil: users.planUntil, unlimited: users.mocksUnlimited })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  if (!row) return { kind: "open" };
  // Not teachers: anyone can pick the teacher role on the Account page. The owner gives a real teacher unlimited mocks.
  const exempt = row.unlimited || (row.kind === "registered" && (await adminRoleOf(userId)) !== null);
  return lessonAccess({ now, createdAt: row.createdAt ?? null, planUntil: toDate(row.planUntil), exempt });
}

/** May this account open a lesson now? */
export async function lessonsLocked(userId: string | null, now = new Date()): Promise<boolean> {
  return (await lessonAccessFor(userId, now)).kind === "locked";
}

export type GrantResult =
  /** `until`: when the lessons are open to (the plan); for a mock-only product, the plan as it was (or null). */
  | { ok: true; userId: string; email: string | null; until: Date | null; mocks: number; product: PricingPlan }
  | { ok: false; reason: "no_account" | "many_accounts" | "already_done" };

/**
 * The owner approved one payment for the account with this user code: PLAN.days more (from the end of a plan
 * still running), PLAN.checks more AI checks and PLAN.mocks more mocks. `approvalKey` (the bot message that was approved) makes a second tap on the
 * same button do nothing. Registered accounts only.
 */
export async function grantPlanByUserCode(rawCode: string, approvalKey: string, now = new Date(), product: PricingPlan = PLAN): Promise<GrantResult> {
  const code = normaliseUserCode(rawCode);
  if (!code) return { ok: false, reason: "no_account" };
  const db = await getDb();
  const matches = await db
    .select({ id: users.id, email: users.email, planUntil: users.planUntil, planChecks: users.planChecks, planChecksFrom: users.planChecksFrom })
    .from(users)
    .where(and(eq(users.kind, "registered"), sql`lower(replace(${users.id}, '-', '')) like ${`${code}%`}`))
    .limit(2)
    .all();
  if (matches.length !== 1) return { ok: false, reason: matches.length ? "many_accounts" : "no_account" };
  return grantPlanTo(matches[0], approvalKey, "telegram-bot", now, product);
}

/** The same grant for one account id: the Approve button on /admin/payments (`grantedBy` = the admin's email). */
export async function grantPlanByUserId(userId: string, approvalKey: string, grantedBy: string, now = new Date(), product: PricingPlan = PLAN): Promise<GrantResult> {
  const target = await (await getDb())
    .select({ id: users.id, email: users.email, planUntil: users.planUntil, planChecks: users.planChecks, planChecksFrom: users.planChecksFrom })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.kind, "registered")))
    .get();
  if (!target) return { ok: false, reason: "no_account" };
  return grantPlanTo(target, approvalKey, grantedBy, now, product);
}

async function grantPlanTo(
  target: { id: string; email: string | null; planUntil: string | null; planChecks: number; planChecksFrom: string | null },
  approvalKey: string,
  grantedBy: string,
  now: Date,
  product: PricingPlan,
): Promise<GrantResult> {
  const db = await getDb();
  const key = `"approval":${JSON.stringify(approvalKey)}`;
  const seen = await db
    .select({ id: accessGrants.id })
    .from(accessGrants)
    .where(and(eq(accessGrants.userId, target.id), like(accessGrants.change, `%${key}%`)))
    .get();
  if (seen) return { ok: false, reason: "already_done" };
  // A product with days (the plan) opens or extends the lessons; a mock-only product (days 0) leaves them as they are.
  const until = product.days > 0 ? extendPlan(toDate(target.planUntil), now, product.days) : toDate(target.planUntil);
  const current = toDate(target.planUntil);
  const running = current !== null && current.getTime() > now.getTime() && target.planChecksFrom !== null;
  await db
    .update(users)
    .set({
      ...(product.days > 0 && until ? { planUntil: until.toISOString() } : {}),
      // Bought again while it runs: the new checks join those left. Else a new run begins, and old unused ones are gone.
      ...(product.checks > 0 ? (running ? { planChecks: sql`${users.planChecks} + ${product.checks}` } : { planChecks: product.checks, planChecksFrom: now.toISOString() }) : {}),
      mocksGranted: sql`${users.mocksGranted} + ${product.mocks}`,
    })
    .where(eq(users.id, target.id))
    .run();
  const change = { addMocks: product.mocks, ...(product.checks > 0 ? { addChecks: product.checks } : {}), plan: product.id, ...(product.days > 0 && until ? { planUntil: until.toISOString() } : {}), approval: approvalKey };
  await db.insert(accessGrants).values({ id: newId(), userId: target.id, grantedBy, change: JSON.stringify(change), createdAt: now.toISOString() }).run();
  return { ok: true, userId: target.id, email: target.email, until, mocks: product.mocks, product };
}
