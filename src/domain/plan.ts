/**
 * The plan and the free trial (owner decisions, 11 Dec 2026; numbers in config/pricing.ts). Pure: the dates come from the
 * database in server/access/plan.ts.
 *
 *  - Lessons are free for TRIAL.days from sign-up (or from TRIAL.startsAt for accounts made before the trial went live).
 *    Accounts made before TRIAL.shortFrom keep TRIAL.legacyDays (10); newer ones get TRIAL.days (3, owner 20 Dec).
 *  - After that, lessons are open only while the account has a plan (`planUntil` in the future). The owner approves a
 *    payment in the Telegram bot, which adds PLAN.days (counted from the end of a plan still running) and PLAN.mocks.
 *  - Admins and accounts with unlimited mocks (given on /admin) are never locked. With ACCESS_LIMITS off (Preview, dev) nothing is.
 *  - One free full mock, once, for finishing every lesson of any one part.
 */
import { LESSONS_FREE, PLAN, TRIAL } from "@/config/pricing";

const DAY_MS = 24 * 60 * 60 * 1000;

export type LessonAccess =
  /** Nobody is limited here (ACCESS_LIMITS off, or LESSONS_FREE), or an admin / unlimited account. */
  | { kind: "open" }
  | { kind: "trial"; endsAt: Date; daysLeft: number; totalDays: number }
  | { kind: "plan"; until: Date }
  | { kind: "locked"; trialEndedAt: Date; planEndedAt: Date | null };

type TrialRule = { days: number; startsAt: string; shortFrom?: string; legacyDays?: number };

/** How many free days this account gets: the old 10 if it was made before TRIAL.shortFrom, else TRIAL.days. */
export function trialDays(createdAt: Date | null, trial: TrialRule = TRIAL): number {
  const shortFrom = trial.shortFrom ? Date.parse(trial.shortFrom) : NaN;
  if (trial.legacyDays && Number.isFinite(shortFrom) && (!createdAt || createdAt.getTime() < shortFrom)) return trial.legacyDays;
  return trial.days;
}

/** When this account's free days end: its trialDays after sign-up, or after TRIAL.startsAt if it signed up before. */
export function trialEndsAt(createdAt: Date | null, trial: TrialRule = TRIAL): Date {
  const launch = Date.parse(trial.startsAt);
  const start = Math.max(createdAt?.getTime() ?? launch, Number.isFinite(launch) ? launch : 0);
  return new Date(start + trialDays(createdAt, trial) * DAY_MS);
}

/** Whole days left, rounded up: 9 days and 1 hour is "10". Never below 1 while time is left. */
export function daysLeft(until: Date, now: Date): number {
  return Math.max(1, Math.ceil((until.getTime() - now.getTime()) / DAY_MS));
}

/** `lessonsFree`: the owner's switch (config/pricing.ts). A plan that was bought still shows as a plan. */
export function lessonAccess(input: { now: Date; createdAt: Date | null; planUntil: Date | null; exempt: boolean }, lessonsFree: boolean = LESSONS_FREE): LessonAccess {
  if (input.exempt) return { kind: "open" };
  const { now, planUntil } = input;
  if (planUntil && planUntil.getTime() > now.getTime()) return { kind: "plan", until: planUntil };
  if (lessonsFree) return { kind: "open" };
  const endsAt = trialEndsAt(input.createdAt);
  if (endsAt.getTime() > now.getTime()) return { kind: "trial", endsAt, daysLeft: daysLeft(endsAt, now), totalDays: trialDays(input.createdAt) };
  return { kind: "locked", trialEndedAt: endsAt, planEndedAt: planUntil };
}

/** The new end of the plan after one payment: PLAN.days from now, or from the end of a plan that is still running. */
export function extendPlan(current: Date | null, now: Date, days: number = PLAN.days): Date {
  const from = current && current.getTime() > now.getTime() ? current.getTime() : now.getTime();
  return new Date(from + days * DAY_MS);
}

/**
 * Lessons that never lock: the one-time CEFRO intro and the "Speakingga tanishtiruv" lesson every new student sees first.
 */
export const ALWAYS_OPEN_LESSONS: ReadonlySet<string> = new Set(["intro", "speaking-intro"]);

/**
 * The lessons that count as "every lesson of the part" for the free mock. Each part's lesson 0 is left out: it is a welcome
 * that is skipped for 1-day plans and returning students, so the later lessons decide.
 */
export const PART_LESSONS: Readonly<Record<"1.1" | "1.2" | "2" | "3", readonly string[]>> = {
  "1.1": [1, 2, 3, "4a", "4b", 5, 6, 7].map((n) => `part-1-1-lesson-${n}`),
  "1.2": [1, 2, 3, 4, 5, 6, 7].map((n) => `part-1-2-lesson-${n}`),
  "2": ["1", "2", "3a", "3b", "4", "5", "bridge", "6", "7", "8"].map((n) => `part-2-lesson-${n}`),
  "3": ["1", "2a", "2b", "3", "4", "5", "6"].map((n) => `part-3-lesson-${n}`),
};

/** The first part whose lessons are all finished, or null. */
export function finishedPart(done: Readonly<Record<string, number>>): keyof typeof PART_LESSONS | null {
  for (const part of Object.keys(PART_LESSONS) as (keyof typeof PART_LESSONS)[]) {
    if (PART_LESSONS[part].every((step) => !!done[step])) return part;
  }
  return null;
}

/** The free mock earned by finishing every lesson of one part: 1 or 0. Once per account (the mock balance subtracts it when used). */
export function earnedMocks(done: Readonly<Record<string, number>>): number {
  return finishedPart(done) ? 1 : 0;
}
