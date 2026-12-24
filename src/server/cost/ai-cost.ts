import "server-only";
import { desc, eq, gte, sql, sum } from "drizzle-orm";
import { COST_COPY } from "@/content/copy/uz";
import { uzDayStart } from "@/domain/access";
import { getEnv } from "@/server/config/env";
import { getDb } from "@/server/db/client";
import { aiCalls, appSettings, users } from "@/server/db/schema";
import { HttpError } from "@/server/errors";
import { FALLBACK_BUDGET_PRICE, costUsd, priceFor } from "@/server/evaluation/pricing";
import { newId } from "@/server/ids";
import { logger } from "@/server/logging/logger";

/*
 * Cost control (the CEFRO v2 plan, "Cost control audit (30 Nov)"):
 *
 *  - every AI call (transcription, evaluation, the audio step) is stored in ai_calls with its USD cost;
 *  - new scoring is refused BEFORE any audio is stored when the kill switch is on (AI_KILL_SWITCH, or the switch on
 *    /admin) or today's spend (Tashkent day) has reached DAILY_SPEND_LIMIT_USD;
 *  - any AI scoring needs a signed-in account (no anonymous scoring).
 *
 * Everything that calls the AI goes through POST /api/speaking/attempts (createAttempt) and a restart of a stored
 * attempt (the process route); a new mock and a class mock are checked here too, so nobody starts a mock that cannot be
 * scored. Teacher class mocks spend the same daily budget: their calls land in ai_calls like any other.
 */

export const KILL_SWITCH_KEY = "ai_kill_switch";

export type AiCallKind = "transcription" | "evaluation" | "audio" | "quick_wins" | "voice";

export interface AiCallRecord {
  userId: string;
  attemptId: string | null;
  kind: AiCallKind;
  provider: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  /** The part of `inputTokens` Google had kept from an earlier call (context caching): billed at a tenth. Not stored. */
  cachedInputTokens?: number;
}

/** USD for one call: the development mock costs nothing; an unknown model is priced at the dearest listed price. */
export function aiCallCost(call: Pick<AiCallRecord, "provider" | "model" | "inputTokens" | "outputTokens" | "cachedInputTokens">): number | null {
  if (call.provider === "mock") return 0;
  const inputTokens = call.inputTokens === null ? null : call.inputTokens - 0.9 * Math.min(call.cachedInputTokens ?? 0, call.inputTokens);
  return costUsd({ inputTokens, outputTokens: call.outputTokens }, priceFor(call.model) ?? FALLBACK_BUDGET_PRICE);
}

/** Store one call. Never throws: losing a cost line must not fail a student's result. */
export async function recordAiCall(call: AiCallRecord, now = new Date()): Promise<void> {
  const { cachedInputTokens: _priced, ...row } = call;
  void _priced;
  try {
    await (await getDb())
      .insert(aiCalls)
      .values({ id: newId(), ...row, costUsd: aiCallCost(call), createdAt: now.toISOString() })
      .run();
  } catch (error) {
    logger.warn("Could not store an AI call's cost", { error, attemptId: call.attemptId, kind: call.kind });
  }
}

/** USD spent on AI calls since `since` (calls with an unknown cost count as 0). */
export async function spendSince(since: Date): Promise<number> {
  const row = await (await getDb()).select({ total: sum(aiCalls.costUsd) }).from(aiCalls).where(gte(aiCalls.createdAt, since.toISOString())).get();
  return Number(row?.total ?? 0);
}

/** Today's spend (since midnight in Tashkent). */
export function spendToday(now = new Date()): Promise<number> {
  return spendSince(uzDayStart(now));
}

/** The first instant of `now`'s month in Tashkent. */
export function uzMonthStart(now: Date): Date {
  const local = new Date(now.getTime() + 5 * 60 * 60 * 1000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - 5 * 60 * 60 * 1000);
}

/** The switch on /admin (stored in app_settings); the environment's AI_KILL_SWITCH is separate and also stops scoring. */
export async function readStoredKillSwitch(): Promise<boolean> {
  const row = await (await getDb()).select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, KILL_SWITCH_KEY)).get();
  return row?.value === "on";
}

export async function saveKillSwitch(byUserId: string, on: boolean, now = new Date()): Promise<void> {
  const value = on ? "on" : "off";
  const at = now.toISOString();
  await (await getDb())
    .insert(appSettings)
    .values({ key: KILL_SWITCH_KEY, value, updatedBy: byUserId, updatedAt: at })
    .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedBy: byUserId, updatedAt: at } })
    .run();
  logger.warn("AI kill switch changed", { on, byUserId });
}

export async function killSwitchOn(): Promise<boolean> {
  return getEnv().AI_KILL_SWITCH || (await readStoredKillSwitch());
}

/**
 * Before anything that will call the AI is stored (an answer, a restart, a new mock). 503 `ai_paused` (kill switch) or
 * 503 `daily_budget_reached` (today's spend ≥ DAILY_SPEND_LIMIT_USD), each with a polite Uzbek message.
 */
export async function assertAiAvailable(now = new Date()): Promise<void> {
  if (await killSwitchOn()) throw new HttpError(503, "ai_paused", COST_COPY.paused, 600);
  const limit = getEnv().DAILY_SPEND_LIMIT_USD;
  const spent = await spendToday(now);
  if (spent >= limit) {
    logger.warn("Daily AI budget reached", { spent, limit });
    throw new HttpError(503, "daily_budget_reached", COST_COPY.budgetReached, secondsToTashkentMidnight(now));
  }
}

/** Any AI scoring needs a signed-in (registered) account. 401 `account_required`. */
export async function assertSignedInForScoring(userId: string): Promise<void> {
  if (!(await scoringNeedsAccount(userId))) return;
  throw new HttpError(401, "account_required", COST_COPY.accountRequired);
}

/** True when this caller may not be scored for want of an account (SCORING_ACCOUNT_REQUIRED). */
export async function scoringNeedsAccount(userId: string | null): Promise<boolean> {
  if (getEnv().SCORING_ACCOUNT_REQUIRED === "off") return false;
  if (!userId) return true;
  const row = await (await getDb()).select({ kind: users.kind }).from(users).where(eq(users.id, userId)).get();
  return row?.kind !== "registered";
}

function secondsToTashkentMidnight(now: Date): number {
  return Math.max(60, Math.ceil((uzDayStart(now).getTime() + 24 * 60 * 60 * 1000 - now.getTime()) / 1000));
}

export interface SpendUser {
  userId: string;
  email: string | null;
  costUsd: number;
  calls: number;
}

/** The users who cost most since `since`, dearest first. */
export async function topUsersByCost(since: Date, limit = 10): Promise<SpendUser[]> {
  const total = sql<number>`coalesce(sum(${aiCalls.costUsd}), 0)`;
  const rows = await (await getDb())
    .select({ userId: aiCalls.userId, email: users.email, costUsd: total, calls: sql<number>`count(*)` })
    .from(aiCalls)
    .leftJoin(users, eq(users.id, aiCalls.userId))
    .where(gte(aiCalls.createdAt, since.toISOString()))
    .groupBy(aiCalls.userId, users.email)
    .orderBy(desc(total))
    .limit(limit)
    .all();
  return rows.map((r) => ({ userId: r.userId, email: r.email, costUsd: Number(r.costUsd), calls: Number(r.calls) }));
}
