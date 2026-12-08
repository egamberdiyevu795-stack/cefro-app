/**
 * Student feedback (docs: 0–10 and an optional comment): after the Part 2 lessons, and once after a full mock result.
 * One per account and kind. Pure.
 */
export const FEEDBACK_KINDS = ["part2_lessons", "full_mock"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const COMMENT_MAX = 1000;

export function isFeedbackKind(value: unknown): value is FeedbackKind {
  return typeof value === "string" && (FEEDBACK_KINDS as readonly string[]).includes(value);
}

export function parseFeedback(body: unknown): { kind: FeedbackKind; rating: number; comment: string | null } | { problem: string } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (!isFeedbackKind(b.kind)) return { problem: "Unknown feedback." };
  if (typeof b.rating !== "number" || !Number.isInteger(b.rating) || b.rating < 0 || b.rating > 10) return { problem: "Rating must be 0 to 10." };
  let comment: string | null = null;
  if (b.comment !== undefined && b.comment !== null) {
    if (typeof b.comment !== "string") return { problem: "Comment must be text." };
    comment = b.comment.trim().slice(0, COMMENT_MAX) || null;
  }
  return { kind: b.kind, rating: b.rating, comment };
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
