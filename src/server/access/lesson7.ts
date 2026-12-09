import "server-only";
import { and, count, eq } from "drizzle-orm";
import type { Lesson7State } from "@/content/lesson-flow/part1-2-lesson-7";
import type { LessonProgress } from "@/domain/lessons/progress";
import { accessLockFor, accessSummary, costLockFor } from "@/server/access/access-store";
import { getDb } from "@/server/db/client";
import { speakingAttempts } from "@/server/db/schema";
import { HttpError } from "@/server/errors";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";
import { assertCanSubmitAttempt } from "@/server/limits/usage-limits";

/*
 * Part 1.2 lesson 7 (9 Dec): every student gets ONE free AI-scored attempt, unlocked once the Part 1.2 lessons are finished.
 * It counts in the per-student and the whole-app daily safety limits like any answer (they are checked on upload,
 * server/limits/usage-limits.ts and server/cost/ai-cost.ts). A second scored attempt uses the free Part 1.2 allowance set
 * in admin (the daily practice allowance); when none is left, the student gets the free self-check.
 *
 * Nothing new is stored: "used" is read from the attempts themselves (`paid_with = 'lesson7'`).
 */

/** Part 1.2 lessons 1–6 finished. (Lesson 0 is an intro that is skipped for 1-day plans and returning students, so the later lessons decide.) */
export const part12LessonsFinished = (progress: Pick<LessonProgress, "done">): boolean =>
  [1, 2, 3, 4, 5, 6].every((n) => !!progress.done[`part-1-2-lesson-${n}`]);

/** Has this account already used its free scored lesson 7 attempt? */
export async function lesson7FreeUsed(userId: string): Promise<boolean> {
  const row = await (await getDb())
    .select({ n: count() })
    .from(speakingAttempts)
    .where(and(eq(speakingAttempts.userId, userId), eq(speakingAttempts.paidWith, "lesson7")))
    .get();
  return (row?.n ?? 0) > 0;
}

/** Is the free scored attempt open to this account right now: lessons finished, not used, and (Telegram login on) a Telegram account? */
export async function lesson7FreeAvailable(userId: string, progress?: LessonProgress): Promise<boolean> {
  if (!part12LessonsFinished(progress ?? (await readLessonProgress(userId)))) return false;
  if ((await accessSummary(userId)).telegramNeeded) return false;
  return !(await lesson7FreeUsed(userId));
}

const LIMIT_CODES = new Set(["daily_limit_reached", "hourly_limit_reached", "capacity_reached", "too_many_in_progress"]);

/**
 * What lesson 7 shows this student: "ai" (the scored test is open: the free one, or one the free single-part allowance pays
 * for), "used" (free test used and no allowance left), "limit" (today's limit is reached: the whole-app AI budget, the AI
 * paused, or this student's own daily limit), or "off" (not signed in, lessons not finished, Telegram sign-in missing).
 */
export async function part12Lesson7State(userId: string | null, progress: LessonProgress | undefined): Promise<Lesson7State | "off"> {
  if (!userId || !progress || !part12LessonsFinished(progress)) return "off";
  const cost = await costLockFor(userId);
  if (cost === "scoring_needs_account") return "off";
  if (cost) return "limit";
  try {
    await assertCanSubmitAttempt(userId);
  } catch (error) {
    if (error instanceof HttpError && LIMIT_CODES.has(error.code)) return "limit";
    throw error;
  }
  if ((await accessSummary(userId)).telegramNeeded) return "off";
  if (!(await lesson7FreeUsed(userId))) return "ai";
  return (await accessLockFor(userId, { practice: "1.2" })) ? "used" : "ai";
}
