import { describe, expect, it } from "vitest";
import { PART11_LESSON_2 } from "./part1-1-lesson-2";
import { PART12_LESSON_2 } from "./part1-2-lesson-2";
import { getLessonFlow } from "./index";
import { speaksOn } from "./shared";
import type { LessonContext } from "./types";

const ctx = { details: {}, extras: {}, answers: {} } as unknown as LessonContext;

describe("item 30: the Part 1.1 and 1.2 answer map shows only where the student speaks", () => {
  it("Part 1.1 lesson 2: the cold answer speaks, the formula teaching does not", () => {
    const flags = PART11_LESSON_2.screens.map((s) => speaksOn(s.items(ctx)));
    expect(flags.some(Boolean)).toBe(true);
    expect(flags.some((f) => !f)).toBe(true);
  });
  it("Part 1.2 lesson 2: the first screens teach, a later one speaks", () => {
    const flags = PART12_LESSON_2.screens.map((s) => speaksOn(s.items(ctx)));
    expect(flags[0]).toBe(false);
    expect(flags.some(Boolean)).toBe(true);
  });

  it("P1.2-B1: no Part 1.2 screen marks two parts as current", () => {
    for (let n = 0; n <= 7; n++) {
      const flow = getLessonFlow(`part-1-2-lesson-${n}`);
      for (const sc of flow?.screens ?? []) expect((sc.part12Map ?? []).filter((x) => x === "progress").length).toBeLessThanOrEqual(1);
    }
  });
});
