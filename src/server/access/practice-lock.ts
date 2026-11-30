import "server-only";
import type { RecordingLock } from "@/domain/consent";
import { accessLockFor } from "@/server/access/access-store";
import { consentRequired, recordingLockFor } from "@/server/consent/consent";

/**
 * The locked screen before a student starts (the brief): pilot consent first (CONSENT_REQUIRED), then access (no mock
 * left, or today's practice used up). The upload and mock routes refuse again on the server; this only saves the student
 * from recording an answer that would be refused.
 */
export async function practiceLockFor(userId: string | null, what: "mock" | "practice" | "resume_mock"): Promise<RecordingLock | null> {
  const consent = consentRequired() ? await recordingLockFor(userId) : null;
  if (consent || what === "resume_mock") return consent;
  return accessLockFor(userId, what);
}
