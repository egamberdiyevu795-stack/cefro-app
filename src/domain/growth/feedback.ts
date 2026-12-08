/**
 * Student feedback (docs: 0–10 and an optional comment): after the Part 2 lessons, and once after a full mock result.
 * One per account and kind. Pure.
 */
export const FEEDBACK_KINDS = ["part2_lessons", "full_mock"] as const;
export type QuestionKind = (typeof FEEDBACK_KINDS)[number];
/** The 5-star rating at the end of a lesson (Umid, 8 Dec): kind "lesson:<step>", one per account and lesson, 1 to 5. */
export type LessonRatingKind = `lesson:${string}`;
export type FeedbackKind = QuestionKind | LessonRatingKind;
export const COMMENT_MAX = 1000;
const LESSON_STEP = /^part-[0-9-]+-lesson-[0-9a-z-]{1,24}$/;

export function lessonRatingKind(step: string): LessonRatingKind {
  return `lesson:${step}`;
}

export function isLessonRatingKind(value: unknown): value is LessonRatingKind {
  return typeof value === "string" && value.startsWith("lesson:") && LESSON_STEP.test(value.slice("lesson:".length));
}

export function isFeedbackKind(value: unknown): value is FeedbackKind {
  return (typeof value === "string" && (FEEDBACK_KINDS as readonly string[]).includes(value)) || isLessonRatingKind(value);
}

export function parseFeedback(body: unknown): { kind: FeedbackKind; rating: number; comment: string | null } | { problem: string } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (!isFeedbackKind(b.kind)) return { problem: "Unknown feedback." };
  const [min, max] = isLessonRatingKind(b.kind) ? [1, 5] : [0, 10];
  if (typeof b.rating !== "number" || !Number.isInteger(b.rating) || b.rating < min || b.rating > max) return { problem: `Rating must be ${min} to ${max}.` };
  let comment: string | null = null;
  if (b.comment !== undefined && b.comment !== null) {
    if (typeof b.comment !== "string") return { problem: "Comment must be text." };
    comment = b.comment.trim().slice(0, COMMENT_MAX) || null;
  }
  return { kind: b.kind, rating: b.rating, comment };
}

/** Lesson ratings by lesson step: count and average stars, lowest average first (the lessons to fix first). */
export function summariseLessonRatings(lines: readonly { kind: string; rating: number }[]): { step: string; count: number; average: number }[] {
  const by = new Map<string, number[]>();
  for (const l of lines) if (isLessonRatingKind(l.kind)) by.set(l.kind.slice("lesson:".length), [...(by.get(l.kind.slice("lesson:".length)) ?? []), l.rating]);
  return [...by.entries()]
    .map(([step, r]) => ({ step, count: r.length, average: Math.round((r.reduce((a, b) => a + b, 0) / r.length) * 10) / 10 }))
    .sort((a, b) => a.average - b.average || b.count - a.count);
}

/** Average and the high (9–10) / low (0–6) split, as usual for a 0–10 question. */
export function summariseRatings(ratings: readonly number[]): { count: number; average: number | null; high: number; low: number } {
  if (!ratings.length) return { count: 0, average: null, high: 0, low: 0 };
  const sum = ratings.reduce((a, b) => a + b, 0);
  return {
    count: ratings.length,
    average: Math.round((sum / ratings.length) * 10) / 10,
    high: ratings.filter((r) => r >= 9).length,
    low: ratings.filter((r) => r <= 6).length,
  };
}
