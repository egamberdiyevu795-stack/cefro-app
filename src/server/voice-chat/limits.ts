import "server-only";
import { and, eq, gte, isNull, like, not, sum, count } from "drizzle-orm";
import { VOICE_LIMITS } from "@/config/voice";
import { VOICE_COPY } from "@/content/copy/voice";
import { uzDayStart } from "@/domain/access";
import { getDb } from "@/server/db/client";
import { aiCalls } from "@/server/db/schema";
import { HttpError } from "@/server/errors";
import { logger } from "@/server/logging/logger";

/*
 * The limits of config/voice.ts, counted on the server from ai_calls (never from what the phone says). An answer is one
 * "voice" call of the model that hears; the model that speaks and the kept knowledge ("-kept", knowledge.ts) are not counted. A session after a mock carries the mock's
 * attempt id, a free talk carries none.
 */

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;
const answers = and(eq(aiCalls.kind, "voice"), not(like(aiCalls.model, "%tts%")), not(like(aiCalls.model, "%-kept")));

async function countAnswers(userId: string, since: Date | null, attemptId: string | null): Promise<number> {
  const row = await (await getDb())
    .select({ n: count() })
    .from(aiCalls)
    .where(and(eq(aiCalls.userId, userId), answers, attemptId ? eq(aiCalls.attemptId, attemptId) : isNull(aiCalls.attemptId), since ? gte(aiCalls.createdAt, since.toISOString()) : undefined))
    .get();
  return row?.n ?? 0;
}

async function voiceUsdToday(now: Date): Promise<number> {
  const row = await (await getDb())
    .select({ total: sum(aiCalls.costUsd) })
    .from(aiCalls)
    .where(and(eq(aiCalls.kind, "voice"), gte(aiCalls.createdAt, uzDayStart(now).toISOString())))
    .get();
  return Number(row?.total ?? 0);
}

/** Before anything is sent to the AI. `attemptId`: the mock answer a coach session is about; null: free talk. */
export async function assertMayTalk(input: { userId: string; attemptId: string | null; exempt: boolean }, now = new Date()): Promise<void> {
  const { userId, attemptId, exempt } = input;
  const [spent, used, today] = await Promise.all([
    voiceUsdToday(now),
    exempt ? 0 : countAnswers(userId, attemptId ? null : new Date(now.getTime() - MONTH_MS), attemptId),
    exempt || attemptId ? 0 : countAnswers(userId, uzDayStart(now), null),
  ]);
  if (spent >= VOICE_LIMITS.dailyUsd) {
    logger.warn("Daily voice budget reached", { spent, limit: VOICE_LIMITS.dailyUsd });
    throw new HttpError(503, "voice_budget_reached", VOICE_COPY.limitApp);
  }
  if (attemptId) {
    if (used >= VOICE_LIMITS.answersPerMock) throw new HttpError(429, "voice_mock_limit", VOICE_COPY.limitMock);
    return;
  }
  if (used >= VOICE_LIMITS.talkAnswersPer30Days) throw new HttpError(429, "voice_month_limit", VOICE_COPY.limitMonth);
  if (today >= VOICE_LIMITS.talkAnswersPerDay) throw new HttpError(429, "voice_day_limit", VOICE_COPY.limitDay);
}
