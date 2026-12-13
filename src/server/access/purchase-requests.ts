import "server-only";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { normaliseUserCode } from "@/domain/credits";
import { grantPlanByUserId, type GrantResult } from "@/server/access/plan";
import { PLAN, productById } from "@/config/pricing";
import { getDb } from "@/server/db/client";
import { purchaseRequests, users } from "@/server/db/schema";
import { newId } from "@/server/ids";

/*
 * Payment requests kept in the database (schema.ts `purchaseRequests`, 13 Dec). The owner sees them on /admin/payments
 * whether or not the Telegram message reached him. One OPEN row per user: a new tap or a new Start updates that row
 * (taps + 1, newest time, Telegram details filled in). An approved row stays as history; the next request opens a new one.
 */

export type RequestKind = "purchase" | "access";

interface Touch {
  kind: RequestKind;
  /** The product of a purchase (config/pricing.ts PRODUCTS); the newest tap decides. */
  packageId?: string | null;
  reason?: string | null;
  viaSite?: boolean;
  telegram?: { chatId: string; username: string | null; name: string | null };
}

async function touch(userId: string, change: Touch, now: Date): Promise<void> {
  const db = await getDb();
  const at = now.toISOString();
  const open = await db
    .select({ id: purchaseRequests.id })
    .from(purchaseRequests)
    .where(and(eq(purchaseRequests.userId, userId), isNull(purchaseRequests.approvedAt)))
    .orderBy(desc(purchaseRequests.updatedAt))
    .get();
  const telegram = change.telegram
    ? { viaTelegram: true, telegramChatId: change.telegram.chatId, telegramUsername: change.telegram.username, telegramName: change.telegram.name }
    : {};
  if (open) {
    await db
      .update(purchaseRequests)
      .set({
        // A purchase is the stronger signal: an "access" Start never turns a purchase back into an access request.
        ...(change.kind === "purchase" ? { kind: "purchase" as const } : {}),
        ...(change.kind === "purchase" && change.packageId ? { packageId: change.packageId } : {}),
        ...(change.reason ? { reason: change.reason } : {}),
        ...(change.viaSite ? { viaSite: true } : {}),
        ...telegram,
        taps: sql`${purchaseRequests.taps} + 1`,
        updatedAt: at,
      })
      .where(eq(purchaseRequests.id, open.id))
      .run();
    return;
  }
  await db
    .insert(purchaseRequests)
    .values({ id: newId(), userId, kind: change.kind, packageId: change.kind === "purchase" ? (change.packageId ?? null) : null, reason: change.reason ?? null, viaSite: !!change.viaSite, ...telegram, taps: 1, createdAt: at, updatedAt: at })
    .run();
}

/** "Sotib olish" tapped on /pricing by a signed-in student. Anonymous ids are ignored (the page asks them to sign up first). */
export async function recordSiteRequest(userId: string, reason: string | null, now = new Date(), packageId: string | null = null): Promise<boolean> {
  const db = await getDb();
  const row = await db.select({ kind: users.kind }).from(users).where(eq(users.id, userId)).get();
  if (row?.kind !== "registered") return false;
  await touch(userId, { kind: "purchase", packageId: productById(packageId)?.id ?? null, reason: reason?.slice(0, 40) || null, viaSite: true }, now);
  return true;
}

/** The account with this user code (the 8 characters in the bot link), when exactly one registered account has it. */
export async function userIdByCode(rawCode: string): Promise<string | null> {
  const code = normaliseUserCode(rawCode);
  if (!code) return null;
  const matches = await (await getDb())
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.kind, "registered"), sql`lower(replace(${users.id}, '-', '')) like ${`${code}%`}`))
    .limit(2)
    .all();
  return matches.length === 1 ? matches[0].id : null;
}

/** Start pressed in the bot with a purchase or access link. Returns false when no single account has that code. */
export async function recordTelegramRequest(
  userCode: string,
  kind: RequestKind,
  telegram: { chatId: string; username: string | null; name: string | null },
  now = new Date(),
  packageId: string | null = null,
): Promise<boolean> {
  const userId = await userIdByCode(userCode);
  if (!userId) return false;
  await touch(userId, { kind, telegram, packageId }, now);
  return true;
}

/** The plan was given (admin page or the bot's button): close this user's open request. */
export async function closeOpenRequest(userId: string, by: string, now = new Date()): Promise<void> {
  await (await getDb())
    .update(purchaseRequests)
    .set({ approvedAt: now.toISOString(), approvedBy: by })
    .where(and(eq(purchaseRequests.userId, userId), isNull(purchaseRequests.approvedAt)))
    .run();
}

export interface PurchaseRequestRow {
  id: string;
  userId: string;
  email: string | null;
  name: string | null;
  planUntil: string | null;
  kind: RequestKind;
  reason: string | null;
  viaSite: boolean;
  viaTelegram: boolean;
  telegramChatId: string | null;
  telegramUsername: string | null;
  telegramName: string | null;
  taps: number;
  packageId: string | null;
  createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
  approvedBy: string | null;
}

/** Newest first: open requests, then approved ones. */
export async function listPurchaseRequests(limit = 200): Promise<PurchaseRequestRow[]> {
  const rows = await (await getDb())
    .select({
      id: purchaseRequests.id,
      userId: purchaseRequests.userId,
      email: users.email,
      name: users.name,
      planUntil: users.planUntil,
      kind: purchaseRequests.kind,
      packageId: purchaseRequests.packageId,
      reason: purchaseRequests.reason,
      viaSite: purchaseRequests.viaSite,
      viaTelegram: purchaseRequests.viaTelegram,
      telegramChatId: purchaseRequests.telegramChatId,
      telegramUsername: purchaseRequests.telegramUsername,
      telegramName: purchaseRequests.telegramName,
      taps: purchaseRequests.taps,
      createdAt: purchaseRequests.createdAt,
      updatedAt: purchaseRequests.updatedAt,
      approvedAt: purchaseRequests.approvedAt,
      approvedBy: purchaseRequests.approvedBy,
    })
    .from(purchaseRequests)
    .leftJoin(users, eq(users.id, purchaseRequests.userId))
    .orderBy(desc(purchaseRequests.updatedAt))
    .limit(limit)
    .all();
  return [...rows.filter((r) => !r.approvedAt), ...rows.filter((r) => r.approvedAt)];
}

/** Approve on /admin/payments: give the plan to the request's account (once per request), close the request. */
export async function approvePurchaseRequest(requestId: string, adminEmail: string, now = new Date()): Promise<GrantResult & { telegramChatId?: string | null }> {
  const db = await getDb();
  const request = await db.select().from(purchaseRequests).where(eq(purchaseRequests.id, requestId)).get();
  if (!request) return { ok: false, reason: "no_account" };
  if (request.approvedAt) return { ok: false, reason: "already_done" };
  const product = productById(request.packageId) ?? PLAN;
  const result = await grantPlanByUserId(request.userId, `admin-payments:${request.id}`, adminEmail, now, product);
  if (result.ok) await closeOpenRequest(request.userId, adminEmail, now);
  return { ...result, telegramChatId: request.telegramChatId };
}
