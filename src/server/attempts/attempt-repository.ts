import "server-only";
import type { PaidWith } from "@/domain/credits";
import { and, count, desc, eq, gte, inArray, lt, max, or, sql } from "drizzle-orm";
import type { RetryFocusItem } from "@/domain/evaluation/stored";
import type { AttemptStatus, FailureCode, ProcessingStage } from "@/domain/speaking/attempt";
import type { AnySpeakingTask } from "@/domain/speaking/any-task";
import type { PointId } from "@/domain/speaking/argument-task";
import type { SpeechMetrics } from "@/domain/speaking/metrics";
import { getDb } from "@/server/db/client";
import { analyticsEvents, evaluations, practiceSessions, quickWins, recordings, speakingAttempts, speakingTasks, transcripts } from "@/server/db/schema";
import { newId, nowIso } from "@/server/ids";

/**
 * Data access for speaking attempts and their related rows.
 * Contains no business rules — those live in attempt-service / processing.
 */

export type AttemptRow = typeof speakingAttempts.$inferSelect;
export type RecordingRow = typeof recordings.$inferSelect;
export type TranscriptRow = typeof transcripts.$inferSelect;
export type EvaluationRow = typeof evaluations.$inferSelect;

export async function ensureTaskSnapshot(task: AnySpeakingTask): Promise<void> {
  const db = await getDb();
  await db
    .insert(speakingTasks)
    .values({
      id: task.id,
      version: task.version,
      level: task.level,
      part: task.part,
      title: task.title,
      content: task,
    })
    .onConflictDoNothing()
    .run();
}

export async function insertAttemptWithRecording(input: {
  attemptId: string;
  userId: string;
  /** The practice session this response belongs to (null only in tests of legacy rows). */
  sessionId: string | null;
  task: AnySpeakingTask;
  previousAttemptId: string | null;
  retryFocus: RetryFocusItem[] | null;
  /** Part 1: where each question's speaking window starts in the recording (kept in `metrics` until transcription). */
  questionOffsetsMs?: number[] | null;
  /** Part 3: the points the student ticked (kept in `metrics` the same way; feedback only). */
  chosenPoints?: PointId[] | null;
  /** What paid for this scoring (domain/credits.ts). */
  paidWith?: PaidWith | null;
  recording: {
    storageProvider: string;
    storageKey: string;
    mimeType: string;
    sizeBytes: number;
    durationMs: number;
  };
}): Promise<AttemptRow> {
  const db = await getDb();
  // Everything inside a transaction uses `tx` only, and nothing slow (no provider call) happens inside one: the
  // transaction is a write transaction (BEGIN IMMEDIATE), so concurrent submissions get distinct attempt numbers.
  return db.transaction(async (tx) => {
    const current = await tx
      .select({ value: max(speakingAttempts.attemptNumber) })
      .from(speakingAttempts)
      .where(and(eq(speakingAttempts.userId, input.userId), eq(speakingAttempts.taskId, input.task.id)))
      .get();
    const now = nowIso();
    const attempt = await tx
      .insert(speakingAttempts)
      .values({
        id: input.attemptId,
        userId: input.userId,
        sessionId: input.sessionId,
        taskId: input.task.id,
        taskVersion: input.task.version,
        attemptNumber: (current?.value ?? 0) + 1,
        previousAttemptId: input.previousAttemptId,
        retryFocus: input.retryFocus,
        paidWith: input.paidWith ?? null,
        // No migration: the offsets (and Part 3's ticked points) wait in the metrics column, and transcription adds
        // the speech metrics to them.
        ...(input.questionOffsetsMs || input.chosenPoints?.length
          ? {
              metrics: {
                ...(input.questionOffsetsMs ? { questionOffsetsMs: input.questionOffsetsMs } : {}),
                ...(input.chosenPoints?.length ? { chosenPoints: input.chosenPoints } : {}),
              },
            }
          : {}),
        status: "uploaded",
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();
    await tx
      .insert(recordings)
      .values({ id: newId(), attemptId: attempt.id, ...input.recording, createdAt: now })
      .run();
    return attempt;
  });
}

export async function findAttempt(attemptId: string): Promise<AttemptRow | undefined> {
  const db = await getDb();
  return db.select().from(speakingAttempts).where(eq(speakingAttempts.id, attemptId)).get();
}

export async function listAttemptsForUserTask(userId: string, taskId: string): Promise<AttemptRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(speakingAttempts)
    .where(and(eq(speakingAttempts.userId, userId), eq(speakingAttempts.taskId, taskId)))
    .orderBy(desc(speakingAttempts.attemptNumber))
    .all();
}

/**
 * Every attempt of one user, newest first, with its task snapshot's title, part and level and its recording length.
 * Only rows whose `userId` is the caller's are ever read: this is the History page's owner check.
 */
export async function listAttemptsForUser(userId: string) {
  const db = await getDb();
  return db
    .select({
      attempt: speakingAttempts,
      title: speakingTasks.title,
      part: speakingTasks.part,
      level: speakingTasks.level,
      recordingDurationMs: recordings.durationMs,
    })
    .from(speakingAttempts)
    .innerJoin(speakingTasks, and(eq(speakingTasks.id, speakingAttempts.taskId), eq(speakingTasks.version, speakingAttempts.taskVersion)))
    .leftJoin(recordings, eq(recordings.attemptId, speakingAttempts.id))
    .where(eq(speakingAttempts.userId, userId))
    .orderBy(desc(speakingAttempts.createdAt), desc(speakingAttempts.id))
    .all();
}

export async function findRecording(attemptId: string): Promise<RecordingRow | undefined> {
  const db = await getDb();
  return db.select().from(recordings).where(eq(recordings.attemptId, attemptId)).get();
}

export async function findLatestTranscript(attemptId: string): Promise<TranscriptRow | undefined> {
  const db = await getDb();
  return db
    .select()
    .from(transcripts)
    .where(eq(transcripts.attemptId, attemptId))
    .orderBy(desc(transcripts.createdAt))
    .get();
}

export type QuickWinsRow = typeof quickWins.$inferSelect;

/** What the extra quick-wins call stored for an attempt; undefined when it did not run or failed. */
export async function findQuickWins(attemptId: string): Promise<QuickWinsRow | undefined> {
  return (await getDb()).select().from(quickWins).where(eq(quickWins.attemptId, attemptId)).get();
}

/** The stored quick wins of many attempts (the backfill and the Tekshiruv page). */
export async function findQuickWinsFor(attemptIds: string[]): Promise<Map<string, QuickWinsRow>> {
  const map = new Map<string, QuickWinsRow>();
  if (attemptIds.length === 0) return map;
  const rows = await (await getDb()).select().from(quickWins).where(inArray(quickWins.attemptId, attemptIds)).all();
  for (const row of rows) map.set(row.attemptId, row);
  return map;
}

/** One row per attempt: a newer run replaces the older. */
export async function saveQuickWins(row: Omit<QuickWinsRow, "id" | "createdAt">): Promise<void> {
  const db = await getDb();
  const createdAt = nowIso();
  await db
    .insert(quickWins)
    .values({ id: newId(), ...row, createdAt })
    .onConflictDoUpdate({ target: quickWins.attemptId, set: { result: row.result, provider: row.provider, model: row.model, inputTokens: row.inputTokens, outputTokens: row.outputTokens, latencyMs: row.latencyMs, createdAt } })
    .run();
}

/** A run that found nothing usable (failed, refused) leaves no older row behind: the result and its quick wins must agree. */
export async function deleteQuickWins(attemptId: string): Promise<void> {
  await (await getDb()).delete(quickWins).where(eq(quickWins.attemptId, attemptId)).run();
}

export async function findLatestEvaluation(attemptId: string): Promise<EvaluationRow | undefined> {
  const db = await getDb();
  return db
    .select()
    .from(evaluations)
    .where(eq(evaluations.attemptId, attemptId))
    .orderBy(desc(evaluations.createdAt))
    .get();
}

/** Latest evaluation per attempt, for list views. */
export async function findLatestEvaluationsFor(attemptIds: string[]): Promise<Map<string, EvaluationRow>> {
  const map = new Map<string, EvaluationRow>();
  if (attemptIds.length === 0) return map;
  const db = await getDb();
  const rows = await db
    .select()
    .from(evaluations)
    .where(inArray(evaluations.attemptId, attemptIds))
    .orderBy(evaluations.createdAt)
    .all();
  for (const row of rows) map.set(row.attemptId, row); // later rows overwrite earlier ones
  return map;
}

/**
 * Atomically claim an attempt for processing. Returns false if it is
 * already being processed (and not stale), already completed, or out of
 * processing runs — this is what prevents two concurrent pipelines for the
 * same attempt and unbounded restarts.
 */
export async function claimAttemptForProcessing(attemptId: string, staleBefore: string, maxProcessingRuns: number): Promise<boolean> {
  const now = nowIso();
  const db = await getDb();
  const result = await db
    .update(speakingAttempts)
    .set({
      status: "processing",
      failureStage: null,
      failureCode: null,
      processingStartedAt: now,
      processingRuns: sql`${speakingAttempts.processingRuns} + 1`,
      updatedAt: now,
    })
    .where(
      and(
        eq(speakingAttempts.id, attemptId),
        // Every run (first, manual restart, stalled re-claim) spends provider money: cap them.
        lt(speakingAttempts.processingRuns, maxProcessingRuns),
        or(
          inArray(speakingAttempts.status, ["uploaded", "failed"]),
          and(
            inArray(speakingAttempts.status, ["processing", "transcribing", "evaluating"]),
            lt(speakingAttempts.processingStartedAt, staleBefore),
          ),
        ),
      ),
    )
    .run();
  return result.rowsAffected === 1;
}

/**
 * Saves the answer to "Bu fikr foydali bo’ldimi?" only if the attempt has none yet (the first answer is kept, so a
 * second tap, a second tab or a replayed request changes nothing). Returns the answer now stored.
 */
export async function saveFeedbackHelpfulOnce(attemptId: string, helpful: boolean): Promise<boolean | null> {
  const db = await getDb();
  const at = nowIso();
  await db
    .update(speakingAttempts)
    .set({ feedbackHelpful: helpful, feedbackHelpfulAt: at, updatedAt: at })
    .where(and(eq(speakingAttempts.id, attemptId), sql`${speakingAttempts.feedbackHelpful} IS NULL`))
    .run();
  const row = await db.select({ helpful: speakingAttempts.feedbackHelpful }).from(speakingAttempts).where(eq(speakingAttempts.id, attemptId)).get();
  return row?.helpful ?? null;
}

export async function setAttemptStatus(attemptId: string, status: AttemptStatus): Promise<void> {
  const db = await getDb();
  await db
    .update(speakingAttempts)
    .set({ status, updatedAt: nowIso() })
    .where(eq(speakingAttempts.id, attemptId))
    .run();
}

export async function markAttemptFailed(
  attemptId: string,
  stage: ProcessingStage | null,
  code: FailureCode,
  processingDurationMs: number,
): Promise<void> {
  const db = await getDb();
  await db
    .update(speakingAttempts)
    .set({ status: "failed", failureStage: stage, failureCode: code, processingDurationMs, updatedAt: nowIso() })
    .where(eq(speakingAttempts.id, attemptId))
    .run();
}

export async function saveTranscript(input: {
  attemptId: string;
  provider: string;
  model: string;
  text: string;
  language: string | null;
  latencyMs: number;
  metrics: SpeechMetrics;
}): Promise<TranscriptRow> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const row = await tx
      .insert(transcripts)
      .values({
        id: newId(),
        attemptId: input.attemptId,
        provider: input.provider,
        model: input.model,
        text: input.text,
        language: input.language,
        latencyMs: input.latencyMs,
        createdAt: nowIso(),
      })
      .returning()
      .get();
    await tx
      .update(speakingAttempts)
      .set({ metrics: input.metrics, updatedAt: nowIso() })
      .where(eq(speakingAttempts.id, input.attemptId))
      .run();
    return row;
  });
}

export async function saveEvaluationAndComplete(
  input: Omit<typeof evaluations.$inferInsert, "id" | "createdAt">,
  processingDurationMs: number,
): Promise<EvaluationRow> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const now = nowIso();
    const row = await tx
      .insert(evaluations)
      .values({ ...input, id: newId(), createdAt: now })
      .returning()
      .get();
    await tx
      .update(speakingAttempts)
      .set({ status: "completed", completedAt: now, processingDurationMs, updatedAt: now })
      .where(eq(speakingAttempts.id, input.attemptId))
      .run();
    return row;
  });
}

/** Attempts created since `sinceIso`, for one user or (userId null) for everyone. Used by the usage limits. */
export async function countAttemptsSince(userId: string | null, sinceIso: string): Promise<number> {
  const where = userId
    ? and(eq(speakingAttempts.userId, userId), gte(speakingAttempts.createdAt, sinceIso))
    : gte(speakingAttempts.createdAt, sinceIso);
  const db = await getDb();
  return (await db.select({ value: count() }).from(speakingAttempts).where(where).get())?.value ?? 0;
}

/** The user's attempts that are being processed right now (stalled ones no longer count). */
export async function countInProgressAttempts(userId: string, processingStaleBefore: string, uploadStaleBefore: string): Promise<number> {
  const db = await getDb();
  return (
    (await db
      .select({ value: count() })
      .from(speakingAttempts)
      .where(
        and(
          eq(speakingAttempts.userId, userId),
          or(
            and(
              inArray(speakingAttempts.status, ["processing", "transcribing", "evaluating"]),
              gte(speakingAttempts.processingStartedAt, processingStaleBefore),
            ),
            and(eq(speakingAttempts.status, "uploaded"), gte(speakingAttempts.createdAt, uploadStaleBefore)),
          ),
        ),
      )
      .get())?.value ?? 0
  );
}

/**
 * The browser's own upload timing (`upload_completed`) for some of one user's attempts, newest event per attempt. Only
 * that user's events are read. It feeds the "where did the minutes go" view (GET /api/speaking/timings).
 */
export async function listUploadTimingsFor(userId: string, attemptIds: string[]): Promise<Map<string, unknown>> {
  const map = new Map<string, unknown>();
  if (attemptIds.length === 0) return map;
  const db = await getDb();
  const rows = await db
    .select({ attemptId: analyticsEvents.attemptId, properties: analyticsEvents.properties })
    .from(analyticsEvents)
    .where(and(eq(analyticsEvents.userId, userId), eq(analyticsEvents.name, "upload_completed"), inArray(analyticsEvents.attemptId, attemptIds)))
    .orderBy(desc(analyticsEvents.occurredAt))
    .all();
  for (const row of rows) if (row.attemptId && !map.has(row.attemptId)) map.set(row.attemptId, row.properties);
  return map;
}

/**
 * The full mock exam this caller's own attempt was recorded in, or null (single practice, someone else's attempt, no
 * session). It lets the part's result page lead back to the mock's overview.
 */
export async function fullMockSessionIdOfAttempt(userId: string, attemptId: string): Promise<string | null> {
  const db = await getDb();
  const row = await db
    .select({ id: practiceSessions.id })
    .from(speakingAttempts)
    .innerJoin(practiceSessions, eq(practiceSessions.id, speakingAttempts.sessionId))
    .where(and(eq(speakingAttempts.id, attemptId), eq(speakingAttempts.userId, userId), eq(practiceSessions.kind, "full_mock")))
    .get();
  return row?.id ?? null;
}

/** The ids of this caller's attempts that were recorded in one of their full mock exams (own attempts only). */
export async function fullMockAttemptIds(userId: string): Promise<Set<string>> {
  const db = await getDb();
  const rows = await db
    .select({ id: speakingAttempts.id })
    .from(speakingAttempts)
    .innerJoin(practiceSessions, eq(practiceSessions.id, speakingAttempts.sessionId))
    .where(and(eq(speakingAttempts.userId, userId), eq(practiceSessions.kind, "full_mock")))
    .all();
  return new Set(rows.map((r) => r.id));
}
