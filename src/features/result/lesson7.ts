import { PART11_MAP, PART12_MAP } from "@/content/lesson-flow/map";
import type { BiggestFix } from "@/domain/evaluation/multilevel/band-scoring";

/*
 * Lesson 7 (Part 1.1 / 1.2, AI-scored where the owner switched it on): what the result page says next to the normal result.
 * Pure. The comparison is with the student's earliest scored attempt of the same part; the score never "fails": when it did
 * not go up (or there is nothing to compare with) the page shows the biggest fix, the lesson that teaches it and a retry.
 */
export type Lesson7Part = "1.1" | "1.2";

export type Lesson7Outcome =
  /** No earlier scored attempt of this part: this one is the first. */
  | { kind: "first" }
  | { kind: "better"; before: number; after: number; max: number }
  /** Same or lower than the earliest (also when either has no usable score). */
  | { kind: "not_better"; before: number | null; after: number | null; max: number | null };

export function lesson7Outcome(before: { band: number; max: number } | null, after: { band: number; max: number } | null, hasEarlier: boolean): Lesson7Outcome {
  if (!hasEarlier) return { kind: "first" };
  if (before && after && after.band > before.band) return { kind: "better", before: before.band, after: after.band, max: after.max };
  return { kind: "not_better", before: before?.band ?? null, after: after?.band ?? null, max: after?.max ?? before?.max ?? null };
}

/** The lesson of the part that teaches this fix (its step and the map's own title). */
export function lesson7FixLesson(part: Lesson7Part, fix: BiggestFix): { step: string; title: string } {
  const lessonNo =
    part === "1.1"
      ? // 2 = answer formula, 3 = strong structures, 4 = own answers
        fix.kind === "question_coverage" ? 2 : fix.kind === "feature" ? 3 : 4
      : // 3 = three question types, 4 = the whole 1.2, 2 = picture skeleton
        fix.kind === "question_coverage" ? 3 : fix.kind === "feature" ? 4 : 2;
  const entry = (part === "1.1" ? PART11_MAP : PART12_MAP)[lessonNo]!;
  return { step: entry.step, title: `${entry.label} · ${entry.title}` };
}

/**
 * The earliest completed attempt of the same part (`samePart`) other than `exceptId` and made before `before`, from the
 * student's attempts newest first (listAttemptsForUser); undefined when there is none. Used for the lesson 7 and lesson 8 comparisons.
 */
export function pickEarliestScored<R extends { part: number; level: string; attempt: { id: string; status: string; createdAt: string } }>(
  rowsNewestFirst: readonly R[],
  exceptId: string,
  before: string,
  samePart: (row: R) => boolean,
): R | undefined {
  return rowsNewestFirst.filter((r) => samePart(r) && r.attempt.status === "completed" && r.attempt.id !== exceptId && r.attempt.createdAt < before).at(-1);
}

/**
 * The attempt a lesson 7 result is compared with, same order for Part 1.1 and 1.2 (`samePart` picks the part): the first
 * scored attempt of the part inside a full mock, else the earliest scored attempt of the part; undefined when neither exists
 * (Part 1.2 then compares with the student's lesson 4 result, see `lesson7Part12Line`).
 */
export function pickLesson7Entry<R extends { part: number; level: string; attempt: { id: string; status: string; createdAt: string } }>(
  rowsNewestFirst: readonly R[],
  exceptId: string,
  before: string,
  samePart: (row: R) => boolean,
  inMock: (row: R) => boolean,
): R | undefined {
  return pickEarliestScored(rowsNewestFirst, exceptId, before, (r) => samePart(r) && inMock(r)) ?? pickEarliestScored(rowsNewestFirst, exceptId, before, samePart);
}
