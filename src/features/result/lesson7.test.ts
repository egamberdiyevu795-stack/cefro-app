import { describe, expect, it } from "vitest";
import { lesson7Line } from "./lesson-cards";
import { examPartOf } from "@/domain/speaking/exam-part";
import { lesson7FixLesson, lesson7Outcome, pickEarliestScored, pickLesson7Entry } from "./lesson7";

describe("lesson 7 comparison", () => {
  it("first scored attempt: nothing to compare with", () => {
    expect(lesson7Outcome(null, { band: 4, max: 6 }, false)).toEqual({ kind: "first" });
  });
  it("better only when the score went up", () => {
    expect(lesson7Outcome({ band: 3, max: 6 }, { band: 4, max: 6 }, true)).toEqual({ kind: "better", before: 3, after: 4, max: 6 });
    expect(lesson7Outcome({ band: 4, max: 6 }, { band: 4, max: 6 }, true).kind).toBe("not_better");
    expect(lesson7Outcome({ band: 5, max: 6 }, { band: 4, max: 6 }, true).kind).toBe("not_better");
    // an earlier attempt that cannot be read is not "better"
    expect(lesson7Outcome(null, { band: 4, max: 6 }, true).kind).toBe("not_better");
  });
  it("the line never says failed, whatever the outcome", () => {
    for (const o of [lesson7Outcome(null, null, false), lesson7Outcome({ band: 3, max: 6 }, { band: 4, max: 6 }, true), lesson7Outcome({ band: 4, max: 6 }, { band: 3, max: 6 }, true), lesson7Outcome(null, null, true)]) {
      expect(lesson7Line(o)).not.toMatch(/fail|muvaffaqiyatsiz|o’tmadi|yiqildi/i);
    }
  });
  it("the biggest fix links to a lesson of the same part, titled as in the map", () => {
    expect(lesson7FixLesson("1.1", { kind: "question_coverage", question_id: 2 })).toEqual({ step: "part-1-1-lesson-2", title: "2-dars · Javob formulasi" });
    expect(lesson7FixLesson("1.1", { kind: "own_words" }).step).toBe("part-1-1-lesson-4");
    expect(lesson7FixLesson("1.2", { kind: "question_coverage", question_id: 1 }).step).toBe("part-1-2-lesson-3");
    expect(lesson7FixLesson("1.2", { kind: "own_words" }).step).toBe("part-1-2-lesson-2");
  });
});

describe("the earliest scored attempt of the same part", () => {
  const row = (id: string, level: string, createdAt: string, status = "completed", part = 1) => ({ part, level, attempt: { id, status, createdAt } });
  // newest first, as listAttemptsForUser returns them
  const rows = [
    row("now", "A2", "2026-12-04T10:00:00Z"),
    row("b1-late", "B1", "2026-12-03T10:00:00Z"),
    row("a2-second", "A2", "2026-12-02T10:00:00Z"),
    row("a2-failed", "A2", "2026-12-01T12:00:00Z", "failed"),
    row("part2", "B2", "2026-12-01T11:00:00Z", "completed", 2),
    row("a2-first", "A2", "2026-12-01T10:00:00Z"),
    row("b1-first", "B1", "2026-11-30T10:00:00Z"),
  ];
  const same = (part: "1.1" | "1.2") => (r: { part: number; level: string }) => examPartOf(r) === part;
  it("Part 1.1 and Part 1.2 are kept apart, and only completed attempts count", () => {
    expect(pickEarliestScored(rows, "now", "2026-12-04T10:00:00Z", same("1.1"))?.attempt.id).toBe("a2-first");
    expect(pickEarliestScored(rows, "now", "2026-12-04T10:00:00Z", same("1.2"))?.attempt.id).toBe("b1-first");
  });
  it("never picks the attempt itself, or one made after it; none gives undefined", () => {
    expect(pickEarliestScored(rows, "a2-first", "2026-12-01T10:00:00Z", same("1.1"))).toBeUndefined();
    expect(pickEarliestScored(rows.slice(0, 1), "now", "2026-12-04T10:00:00Z", same("1.1"))).toBeUndefined();
  });
});

describe("lesson 7 entry order (Part 1.1 and 1.2)", () => {
  const row = (id: string, createdAt: string, part: number, status = "completed") => ({ part, level: "B1", attempt: { id, status, createdAt } });
  const rows = [row("late", "2026-03", 1), row("mock2", "2026-02", 1), row("practice", "2026-01", 1), row("mock1", "2026-02-01", 1), row("other", "2025-12", 2)]; // newest first
  it("prefers the first scored mock answer, else the earliest scored attempt", () => {
    const mocks = new Set(["mock1", "mock2"]);
    const pick = (inMock: (r: (typeof rows)[number]) => boolean) => pickLesson7Entry(rows, "now", "2026-12", (r) => r.part === 1, inMock)?.attempt.id;
    expect(pick((r) => mocks.has(r.attempt.id))).toBe("mock1");
    expect(pick(() => false)).toBe("mock1");
    expect(pickLesson7Entry(rows.slice(0, 3), "now", "2026-12", (r) => r.part === 1, () => false)?.attempt.id).toBe("practice");
    expect(pickLesson7Entry([], "now", "2026-12", () => true, () => true)).toBeUndefined();
  });
});
