import "server-only";
import { parseStoredEvaluation, type RetryFocusItem } from "@/domain/evaluation/stored";
import type { AttemptSummary, AttemptView } from "@/domain/speaking/attempt";
import type { HistoryAttempt } from "@/domain/speaking/history";
import { getAnySpeakingTask } from "@/content/speaking";
import { fullMockLive } from "@/config/features";
import { isTaskLive as isPartLive } from "@/config/part-live";
import type { AnySpeakingTask } from "@/domain/speaking/any-task";
import { isArgumentTask } from "@/domain/speaking/any-task";
import { validChosenPoints } from "@/domain/speaking/argument-task";
import { validQuestionOffsets } from "@/domain/speaking/metrics";
import { trackServerEvent } from "@/server/analytics/track";
import { HttpError } from "@/server/errors";
import { assertOwnedOrNotFound, ownsResource } from "@/server/identity/authorization";
import { newId } from "@/server/ids";
import { assertCanSubmitAttempt } from "@/server/limits/usage-limits";
import { chargeForScoring, settleCharge } from "@/server/access/access-store";
import { lesson7FreeAvailable } from "@/server/access/lesson7";
import { assertAiAvailable, assertSignedInForScoring } from "@/server/cost/ai-cost";
import type { PaidWith } from "@/domain/credits";
import { examPartOf } from "@/domain/speaking/exam-part";
import { logger } from "@/server/logging/logger";
import { assertMockAcceptsPart, findOwnedMockSession, isFullMockSession } from "@/server/sessions/mock-service";
import { createPracticeSession, resolveOwnedSessionId } from "@/server/sessions/session-service";
import { getAudioStorage } from "@/server/storage";
import * as repo from "./attempt-repository";
import { containerForMime, sniffAudioContainer } from "./audio-format";
import { toAttemptSummary, toAttemptView, toHistoryAttempt } from "./attempt-views";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
export const ACCEPTED_AUDIO_TYPES = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/x-m4a"];

export interface CreateAttemptInput {
  userId: string;
  taskId: string;
  audio: Buffer;
  mimeType: string;
  durationMs: number;
  previousAttemptId: string | null;
  /** Session id supplied by the client. Used only if it is one of the user's own; otherwise a new one is made. */
  sessionId?: string | null;
  /**
   * Idempotency key chosen by the browser (a UUID, used as the attempt id). Sending the same recording again
   * after a lost response returns the attempt that was already created instead of making a second one.
   */
  clientAttemptId?: string | null;
  /** Part 1 (one recording per part): the start of each question's speaking window, in recording time. */
  questionOffsetsMs?: unknown;
  /** Part 3: the points the student ticked on the preparation screen. Feedback only; the evaluator judges what was said. */
  chosenPoints?: unknown;
  /** 8: the lesson 8 Part 2 retest (`?lesson=8`), scored free once per account. */
  lesson?: number | null;
}

/**
 * Real attempts only for parts that are live (`PART_LIVE`). Part 1.1, 1.2 and 3 are not yet: their tasks open only in
 * mock mode, which never uploads. Tests pass their own rule.
 */
export type PartLiveRule = (task: AnySpeakingTask) => boolean;
export const isTaskLive: PartLiveRule = isPartLive;

/** The attempt already created for this idempotency key, or undefined. Someone else's id is a conflict. */
async function findResubmittedAttempt(userId: string, clientAttemptId: string | null | undefined) {
  if (!clientAttemptId) return undefined;
  const existing = await repo.findAttempt(clientAttemptId);
  if (existing && !ownsResource(userId, existing)) {
    throw new HttpError(409, "attempt_conflict", "Bu yozuvni yuborib bo’lmadi. Javobingizni qayta yozib oling.");
  }
  return existing;
}

/**
 * Store a submitted recording and create its attempt (status "uploaded").
 * Audio is written to storage BEFORE the database row, so an attempt never
 * points at audio that does not exist.
 */
export async function createAttempt(input: CreateAttemptInput, options: { isLive?: PartLiveRule; fullMockLive?: boolean } = {}): Promise<AttemptView> {
  const task = getAnySpeakingTask(input.taskId);
  if (!task) throw new HttpError(404, "task_not_found", "Bunday topshiriq yo’q.");
  // A recording that belongs to one of the caller's full mocks needs the mock to be open (all four parts live), not
  // each part on its own; every other recording needs its own part to be live.
  const mockSession = await findOwnedMockSession(input.userId, input.sessionId);
  const taskLive = (options.isLive ?? isTaskLive)(task);
  if (!taskLive && !(mockSession && (options.fullMockLive ?? fullMockLive()))) throw new HttpError(404, "task_not_found", "Bunday topshiriq yo’q.");
  if (input.clientAttemptId && !UUID_PATTERN.test(input.clientAttemptId)) {
    throw new HttpError(400, "invalid_fields", "Yuborilgan faylda ma’lumot yetishmadi.");
  }

  // A resend of a recording that already arrived (the first response was lost): no second attempt, no limit hit.
  const resubmitted = await findResubmittedAttempt(input.userId, input.clientAttemptId);
  if (resubmitted) return getAttemptViewForUser(input.userId, resubmitted.id);

  const baseMime = input.mimeType.split(";")[0].trim().toLowerCase();
  if (!ACCEPTED_AUDIO_TYPES.includes(baseMime)) {
    throw new HttpError(415, "unsupported_audio", "Bu audio format qo’llab-quvvatlanmaydi.");
  }
  if (input.audio.byteLength === 0) {
    throw new HttpError(400, "empty_audio", "Yozuv bo’sh.");
  }
  if (input.audio.byteLength > MAX_AUDIO_BYTES) {
    throw new HttpError(413, "audio_too_large", "Yozuv juda katta.");
  }
  if (sniffAudioContainer(input.audio) !== containerForMime(baseMime)) {
    throw new HttpError(415, "unsupported_audio", "Bu fayl haqiqiy yozuvga o’xshamaydi.");
  }

  // A mock that ended, ran out of its 24 hours, or already has this part takes nothing more.
  if (mockSession) await assertMockAcceptsPart(mockSession, task.id);

  // Cost control (server/cost/ai-cost.ts) comes before anything is stored or any provider is called: an account, the
  // kill switch, today's budget, then the rate limits.
  await assertSignedInForScoring(input.userId);
  await assertAiAvailable();
  await assertCanSubmitAttempt(input.userId, Date.now(), { fullMock: mockSession !== null });

  // Retry: the previous attempt must be the user's own, for the same task, and evaluated.
  let retryFocus: RetryFocusItem[] | null = null;
  let previousPaidWith: PaidWith | null | undefined;
  if (input.previousAttemptId) {
    const previous = await repo.findAttempt(input.previousAttemptId);
    if (!previous || !ownsResource(input.userId, previous) || previous.taskId !== task.id) {
      throw new HttpError(400, "invalid_previous_attempt", "Oldingi urinish topilmadi.");
    }
    // Answers stored before credits existed: a part of a full mock counts as paid by the mock.
    previousPaidWith = previous.paidWith ?? ((await isFullMockSession(previous.sessionId)) ? "mock" : "practice");
    const previousEvaluation = await repo.findLatestEvaluation(previous.id);
    retryFocus = previousEvaluation
      ? (parseStoredEvaluation(previousEvaluation.schemaVersion, previousEvaluation.result)?.retry_focus ?? null)
      : null;
  }

  // Credits (domain/credits.ts): how this scoring is paid, refused when it cannot be. Still before anything is stored.
  const part = examPartOf(task);
  if (!part) throw new HttpError(400, "invalid_task", "Bu topshiriq topilmadi.");
  const charge = await chargeForScoring({
    userId: input.userId,
    part,
    mockSession: mockSession !== null,
    previousPaidWith,
    lesson8: input.lesson === 8 && part === "2",
    // The Part 1.1 / 1.2 lesson 7 test: free once per account and part once the lessons are finished (server/access/lesson7.ts).
    // Every part's last lesson since 14 Dec (Part 2 lesson "9-dars", Part 3 lesson 6).
    lesson7Free: input.lesson === 7 ? await lesson7FreeAvailable(input.userId, part) : false,
  });

  // Part 1: offsets that don't fit the task (count, order, length) are dropped; the answer is still scored.
  const questionOffsetsMs = !isArgumentTask(task) && task.delivery
    ? validQuestionOffsets(input.questionOffsetsMs, task.prompts.length, Math.round(input.durationMs))
    : null;
  // Part 3: ticked points that don't fit the task (unknown ids, repeats, more than two per side) are dropped too.
  const chosenPoints = isArgumentTask(task) ? validChosenPoints(input.chosenPoints) : null;

  const attemptId = input.clientAttemptId ?? newId();
  const storage = getAudioStorage();
  // Extension comes from the validated container, never from client input.
  const extension = containerForMime(baseMime) ?? "bin";
  const storageKey = `speaking/${input.userId}/${attemptId}.${extension}`;

  try {
    await storage.save(storageKey, input.audio, baseMime);
  } catch (error) {
    logger.error("Failed to store recording", { error, attemptId });
    throw new HttpError(503, "storage_failed", "Yozuvingizni saqlab bo’lmadi. Qayta urinib ko’ring.");
  }

  let attempt: repo.AttemptRow;
  let sessionId: string;
  try {
    sessionId = (await resolveOwnedSessionId(input.userId, input.sessionId)) ?? (await createPracticeSession(input.userId));
    await repo.ensureTaskSnapshot(task);
    attempt = await repo.insertAttemptWithRecording({
    attemptId,
    userId: input.userId,
    sessionId,
    task,
    previousAttemptId: input.previousAttemptId,
    retryFocus,
    questionOffsetsMs,
    chosenPoints,
    paidWith: charge.paidWith,
    recording: {
      storageProvider: storage.provider,
      storageKey,
      mimeType: baseMime,
      sizeBytes: input.audio.byteLength,
      durationMs: Math.max(0, Math.round(input.durationMs)),
    },
  });
  } catch (error) {
    // Two sends of the same recording raced and the other one created the attempt: its audio is this key, keep it.
    const raced = await findResubmittedAttempt(input.userId, input.clientAttemptId).catch(() => undefined);
    if (raced) return getAttemptViewForUser(input.userId, raced.id);
    // The attempt row was not created, so the stored bytes would be orphaned: remove them (best effort).
    await storage.delete?.(storageKey).catch((cleanupError) => logger.warn("Could not remove an orphaned recording", { error: cleanupError, attemptId }));
    throw error;
  }

  await settleCharge(input.userId, charge);

  await trackServerEvent({
    name: "recording_submitted",
    userId: input.userId,
    sessionId,
    taskId: task.id,
    attemptId: attempt.id,
    properties: {
      attemptNumber: attempt.attemptNumber,
      durationMs: Math.round(input.durationMs),
      sizeBytes: input.audio.byteLength,
      mimeType: baseMime,
      isRetry: Boolean(input.previousAttemptId),
    },
  });

  return getAttemptViewForUser(input.userId, attempt.id);
}

/** Load an attempt the user owns. Other users' attempts are reported as not found. */
export async function getOwnedAttempt(userId: string, attemptId: string): Promise<repo.AttemptRow> {
  // Only a genuinely missing (or foreign) row is a 404; a database failure propagates and is reported as one.
  const attempt = UUID_PATTERN.test(attemptId) ? await repo.findAttempt(attemptId) : undefined;
  return assertOwnedOrNotFound(userId, attempt, () => new HttpError(404, "attempt_not_found", "Bu urinish topilmadi."));
}

export async function getAttemptViewForUser(userId: string, attemptId: string): Promise<AttemptView> {
  const attempt = await getOwnedAttempt(userId, attemptId);
  const [recording, transcript, evaluation, quickWins] = await Promise.all([
    repo.findRecording(attempt.id),
    repo.findLatestTranscript(attempt.id),
    repo.findLatestEvaluation(attempt.id),
    repo.findQuickWins(attempt.id),
  ]);
  return toAttemptView(attempt, { recording, transcript, evaluation, quickWins });
}

/**
 * The student's answer to "Bu fikr foydali bo’ldimi?" for their own scored attempt. One answer per attempt: the
 * first is kept and returned; a later, different answer is ignored (not an error), so the page always shows what is
 * stored. Only a completed (scored) attempt has feedback to rate.
 */
export async function saveFeedbackHelpful(userId: string, attemptId: string, helpful: unknown): Promise<{ helpful: boolean }> {
  if (typeof helpful !== "boolean") throw new HttpError(400, "invalid_body", "Ha yoki Yo’q deb javob bering.");
  const attempt = await getOwnedAttempt(userId, attemptId);
  if (attempt.status !== "completed") throw new HttpError(409, "attempt_not_scored", "Bu javobda hali baholanadigan fikr yo’q.");
  const stored = await repo.saveFeedbackHelpfulOnce(attempt.id, helpful);
  return { helpful: stored ?? helpful };
}

export async function listAttemptSummaries(userId: string, taskId: string): Promise<AttemptSummary[]> {
  const attempts = await repo.listAttemptsForUserTask(userId, taskId);
  const evaluationsByAttempt = await repo.findLatestEvaluationsFor(attempts.map((a) => a.id));
  return attempts.map((attempt) => toAttemptSummary(attempt, evaluationsByAttempt.get(attempt.id)));
}

/**
 * The History page's list: every attempt the user owns, newest first. The same owner rule as the result page: only
 * rows recorded under the caller's canonical user id are read, so no one else's attempt can ever appear.
 */
export async function listAttemptHistory(userId: string): Promise<HistoryAttempt[]> {
  const rows = await repo.listAttemptsForUser(userId);
  const evaluationsByAttempt = await repo.findLatestEvaluationsFor(rows.map((row) => row.attempt.id));
  return rows.map((row) => toHistoryAttempt(row, evaluationsByAttempt.get(row.attempt.id)));
}

export async function getRecordingAudio(
  userId: string,
  attemptId: string,
): Promise<{ data: Buffer; mimeType: string }> {
  await getOwnedAttempt(userId, attemptId);
  const recording = await repo.findRecording(attemptId);
  if (!recording) throw new HttpError(404, "recording_not_found", "Yozuv topilmadi.");
  const data = await getAudioStorage().read(recording.storageKey);
  return { data, mimeType: recording.mimeType };
}
