import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { PART_LESSONS } from "@/domain/plan";
import type { Lesson7State } from "@/content/lesson-flow/part1-2-lesson-7";
import { getAnySpeakingTask } from "@/content/speaking";
import type { LessonProgress } from "@/domain/lessons/progress";
import { examPartOf } from "@/domain/speaking/exam-part";
import { accessLockFor, accessSummary, costLockFor } from "@/server/access/access-store";
import { getDb } from "@/server/db/client";
import { speakingAttempts } from "@/server/db/schema";
import { HttpError } from "@/server/errors";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";
import { assertCanSubmitAttempt } from "@/server/limits/usage-limits";

/*
 * Lesson 7 of Part 1.1 and Part 1.2 (Part 1.2 since 9 Dec; Part 1.1 since 11 Dec, owner: "free evaluation in the last lesson
 * of each part"): every student gets ONE free AI-scored attempt per part, unlocked once that part's lessons are finished.
 * It counts in the per-student and the whole-app daily safety limits like any answer (they are checked on upload,
 * server/limits/usage-limits.ts and server/cost/ai-cost.ts). A second scored attempt uses the free allowance of that part set
 * in admin (the daily practice allowance); when none is left, the student gets the free self-check.
 *
 * Nothing new is stored: "used" is read from the attempts themselves (`paid_with = 'lesson7'`, by the task's part).
 */

/** Since 14 Dec (owner: "give every part a free evaluation at the last lesson") Part 2 and Part 3 too. */
export type Lesson7Part = "1.1" | "1.2" | "2" | "3";

/**
 * That part's lessons before its last one are finished, so the last lesson's free scored test opens.
 *  - Part 1.1 / 1.2: lessons 1–6 (lesson 0 is an intro that is skipped for 1-day plans and returning students);
 *  - Part 2: lesson 5, once the whole answer is built (23 Dec; it was the last lesson, and 6% of students got there). Lesson 7
 *    still counts for students who came by the old order;
 *  - Part 3: lesson 5 (its last lesson is part-3-lesson-6; lesson 0 is skipped for 1-day plans).
 */
export const lesson7LessonsFinished = (part: Lesson7Part, progress: Pick<LessonProgress, "done">): boolean => {
  if (part === "2") return !!progress.done["part-2-lesson-5"] || !!progress.done["part-2-lesson-7"];
  if (part === "3") return !!progress.done["part-3-lesson-5"];
  return PART_LESSONS[part].slice(0, -1).every((step) => !!progress.done[step]);
};

/** The parts whose last lesson has the free scored test, and the step of that lesson. */
export const LESSON7_STEPS: Record<Lesson7Part, string> = {
  "1.1": "part-1-1-lesson-7",
  "1.2": "part-1-2-lesson-7",
  "2": "part-2-lesson-8",
  "3": "part-3-lesson-6",
};
export const lesson7PartOfStep = (step: string): Lesson7Part | null =>
  (Object.entries(LESSON7_STEPS).find(([, s]) => s === step)?.[0] as Lesson7Part | undefined) ?? null;
export const isLesson7Part = (value: unknown): value is Lesson7Part => value === "1.1" || value === "1.2" || value === "2" || value === "3";

/** Part 1.2 lessons 1–6 finished. */
export const part12LessonsFinished = (progress: Pick<LessonProgress, "done">): boolean => lesson7LessonsFinished("1.2", progress);

/**
 * Has this account already used its free scored lesson 7 attempt? An attempt that failed (the AI provider's quota, billing
 * or an outage) does not count: the free attempt is given back (spec 11 Dec).
 */
export async function lesson7FreeUsed(userId: string, part: Lesson7Part = "1.2"): Promise<boolean> {
  const rows = await (await getDb())
    .select({ taskId: speakingAttempts.taskId })
    .from(speakingAttempts)
    .where(and(eq(speakingAttempts.userId, userId), eq(speakingAttempts.paidWith, "lesson7"), ne(speakingAttempts.status, "failed")))
    .all();
  return rows.some(({ taskId }) => {
    const task = getAnySpeakingTask(taskId);
    // An attempt whose task is no longer known counts for Part 1.2 (the only lesson 7 test before 11 Dec).
    return (task ? examPartOf(task) : "1.2") === part;
  });
}

/** Is the free scored attempt open to this account right now: lessons finished, not used, and (Telegram login on) a Telegram account? */
export async function lesson7FreeAvailable(userId: string, part: Lesson7Part = "1.2", progress?: LessonProgress): Promise<boolean> {
  if (!lesson7LessonsFinished(part, progress ?? (await readLessonProgress(userId)))) return false;
  if ((await accessSummary(userId)).telegramNeeded) return false;
  return !(await lesson7FreeUsed(userId, part));
}

const LIMIT_CODES = new Set(["daily_limit_reached", "hourly_limit_reached", "capacity_reached", "too_many_in_progress"]);

/**
 * What lesson 7 shows this student: "ai" (the scored test is open: the free one, or one the free single-part allowance pays
 * for), "used" (free test used and no allowance left), "unavailable" (the AI paused in admin or the whole-app daily budget
 * reached), "limit" (this student's own daily or hourly limit), or "off" (not signed in, lessons not finished, Telegram sign-in missing).
 */
export async function lesson7State(part: Lesson7Part, userId: string | null, progress: LessonProgress | undefined): Promise<Lesson7State | "off"> {
  if (!userId || !progress || !lesson7LessonsFinished(part, progress)) return "off";
  const cost = await costLockFor(userId);
  if (cost === "scoring_needs_account") return "off";
  // Paused by the admin or the whole app's budget reached: not the student's fault, and the free attempt stays theirs.
  if (cost === "ai_paused" || cost === "budget_reached") return "unavailable";
  if (cost) return "limit";
  try {
    await assertCanSubmitAttempt(userId);
  } catch (error) {
    if (error instanceof HttpError && LIMIT_CODES.has(error.code)) return "limit";
    throw error;
  }
  if ((await accessSummary(userId)).telegramNeeded) return "off";
  if (!(await lesson7FreeUsed(userId, part))) return "ai";
  return (await accessLockFor(userId, { practice: part })) ? "used" : "ai";
}

/**
 * Is the free scored test this part's only free AI check for this student, so trying again costs money? False while the
 * admin settings give free answers of the part every day, or the account has its own allowance or tests given on /admin.
 */
export async function lesson7IsOnlyFree(userId: string, part: Lesson7Part): Promise<boolean> {
  const s = await accessSummary(userId);
  return s.limited && s.freePracticeByPart[part] === 0 && s.access.practicePerDay === null && !s.access.practiceUnlimited && s.partTestsLeft[part] === 0 && s.planChecksLeft === 0;
}

/** Part 1.2's lesson 7 state (kept for the callers written before Part 1.1 had its free test). */
export const part12Lesson7State = (userId: string | null, progress: LessonProgress | undefined) => lesson7State("1.2", userId, progress);
