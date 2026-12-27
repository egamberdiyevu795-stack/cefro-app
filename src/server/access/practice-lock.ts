import "server-only";
import { examPartLabel, type ExamPartId } from "@/domain/speaking/exam-part";
import type { RecordingLock } from "@/domain/consent";
import { isMockRetry } from "@/domain/credits";
import { accessLimitsOn, readAccessSettings, accessLockFor, accessSummary, costLockFor } from "@/server/access/access-store";
import { findAttempt } from "@/server/attempts/attempt-repository";
import { consentRequired, recordingLockFor } from "@/server/consent/consent";
import { isFullMockSession } from "@/server/sessions/mock-service";
import { planRetry } from "@/domain/credits";
import { isLesson7Part, lesson7FreeAvailable } from "@/server/access/lesson7";

/**
 * The locked screen before a student starts (the brief): pilot consent first (CONSENT_REQUIRED), then cost control (an
 * account, the kill switch, today's AI budget), then credits (no mock left, no retry left, or today's practice used up).
 * The upload and mock routes refuse again on the server; this only saves the student from recording an answer that
 * would be refused.
 *
 * `{ practice: part }`: a practice answer of that part (each part has its own free number a day, domain/access.ts).
 * `retryOf`: the answer being retried. A retry of a mock answer is paid with the retry balance, not daily practice.
 * `lesson8`: the lesson 8 retest, free once per account. `lesson7`: the Part 1.1 / 1.2 lesson 7 test, free once per account and part.
 */
export async function practiceLockFor(
  userId: string | null,
  what: "mock" | { practice: ExamPartId } | "resume_mock",
  options: { retryOf?: string | null; lesson8?: boolean; lesson7?: boolean } = {},
): Promise<RecordingLock | null> {
  const consent = consentRequired() ? await recordingLockFor(userId) : null;
  if (consent) return consent;
  if (what === "resume_mock") return costLockFor(userId);
  if (what !== "mock" && userId && (options.retryOf || options.lesson8 || options.lesson7)) {
    const cost = await costLockFor(userId);
    if (cost) return cost;
    if (!accessLimitsOn()) return null;
    const summary = await accessSummary(userId);
    if (options.retryOf) {
      const previous = await findAttempt(options.retryOf).catch(() => undefined);
      if (previous && previous.userId === userId) {
        const paid = previous.paidWith ?? ((await isFullMockSession(previous.sessionId)) ? "mock" : "practice");
        if (isMockRetry(paid)) return planRetry(summary.retriesLeft, summary.mocksLeft) === "none" ? "no_retries" : null;
      }
    } else if (options.lesson8 && summary.lesson8Free) return null;
    else if (options.lesson7 && typeof what === "object" && isLesson7Part(what.practice) && (await lesson7FreeAvailable(userId, what.practice))) return null;
  }
  const lock = await accessLockFor(userId, what);
  // A visitor was told "sign up, it is free", signed up, and met the paid lock (26 Dec). Where the part has no free check for a
  // new account either, the price is said now, not after the sign-up.
  if (lock === "scoring_needs_account" && typeof what === "object" && !options.lesson7 && !options.lesson8 && !options.retryOf && accessLimitsOn()) {
    if ((await readAccessSettings()).freePracticeByPart[what.practice] <= 0) return "practice_limit";
  }
  return lock;
}

/** "Part 3" when this lock is there because the part's AI check is paid (not because today's free try is used up), for the lock's title. */
export async function paidPartOf(lock: RecordingLock | null, part: ExamPartId): Promise<string | null> {
  if (lock !== "practice_limit") return null;
  return (await readAccessSettings()).freePracticeByPart[part] <= 0 ? examPartLabel(part) : null;
}
