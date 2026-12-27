import type { Left } from "@/domain/access";

/**
 * Credits (the CEFRO v2 plan, "Paywall (draft, 30 Nov)"). Each account has two balances, both worked out from the
 * database (server/access/access-store.ts), never sent by the browser:
 *
 *  - MOCK balance: free + given (admin panel, purchases) − own mocks started − mock credits turned into retries.
 *    A full mock needs 1, checked before anything is stored. Teacher class mocks do not use it (they spend the
 *    daily AI budget only).
 *  - RETRY balance ("Shu maqsad bilan qayta urinish" on a mock answer): every started mock gives 1 free retry; when
 *    none is left, 1 mock credit turns into 4 retries at the moment of the retry.
 *
 * The lesson 8 Part 2 retest is scored free once per account, and so is the Part 1.2 lesson 7 test (once lessons 0–6 are
 * finished); daily practice keeps its own allowance (domain/access.ts).
 * Pure.
 */

export const FREE_RETRIES_PER_MOCK = 1;
export const RETRIES_PER_MOCK_CREDIT = 4;

/** What paid for a scoring (speaking_attempts.paid_with). */
export type PaidWith = "mock" | "retry" | "lesson8" | "lesson7" | "practice" | "part_test" | "plan";

export interface RetryCounts {
  /** Every full mock this account started, class mocks included (each gives a free retry). */
  mocksStarted: number;
  /** Mock credits turned into retries. */
  mocksConverted: number;
  /** Scorings paid with a retry. */
  retriesUsed: number;
  /** Retries given on /admin (users.retries_granted). */
  retriesGranted?: number;
}

export function retriesLeft(counts: RetryCounts, unlimited = false): Left {
  if (unlimited) return "unlimited";
  return Math.max(
    0,
    counts.mocksStarted * FREE_RETRIES_PER_MOCK + counts.mocksConverted * RETRIES_PER_MOCK_CREDIT + (counts.retriesGranted ?? 0) - counts.retriesUsed,
  );
}

/** How the next retry is paid: a retry left, or 1 mock credit turned into 4 (one of them used now), or nothing. */
export type RetryPlan = "use_retry" | "convert_mock" | "none";

export function planRetry(retries: Left, mocks: Left): RetryPlan {
  if (retries === "unlimited" || retries > 0) return "use_retry";
  if (mocks === "unlimited" || mocks > 0) return "convert_mock";
  return "none";
}

/** A retry of an answer that a mock or a retry paid for is a mock retry (it uses the retry balance). */
export function isMockRetry(previousPaidWith: PaidWith | null): boolean {
  return previousPaidWith === "mock" || previousPaidWith === "retry";
}

/** The note next to the retry button: "3 ta qayta urinish qoldi", "1 mock → 4 ta qayta urinish", "Qayta urinish qolmadi". */
export type RetryNote = { kind: "left"; n: number } | { kind: "converts" } | { kind: "none" } | { kind: "unlimited" };

export function retryNote(retries: Left, mocks: Left): RetryNote {
  if (retries === "unlimited") return { kind: "unlimited" };
  if (retries > 0) return { kind: "left", n: retries };
  return planRetry(retries, mocks) === "convert_mock" ? { kind: "converts" } : { kind: "none" };
}

/**
 * The user code students send on Telegram (buy link, support) and the admin types to add credits: the first 8 characters
 * of the account id, never the whole id (for a browser without an account the id is its login cookie).
 */
export const USER_CODE_LENGTH = 8;

export function userCodeOf(userId: string): string {
  return userId.replace(/[^0-9a-z]/gi, "").slice(0, USER_CODE_LENGTH).toLowerCase();
}

/** A typed code, cleaned ("  AB12-cd34 " → "ab12cd34"); null when it cannot be one. */
export function normaliseUserCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toLowerCase().replace(/[^0-9a-z]/g, "");
  return code.length === USER_CODE_LENGTH ? code : null;
}
