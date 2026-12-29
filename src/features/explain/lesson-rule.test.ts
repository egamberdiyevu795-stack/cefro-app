import { describe, expect, it } from "vitest";
import { lessonForSignal } from "./lesson-rule";

describe("the lesson for a skipped question", () => {
  it.each([
    ["1.1", 3, "part-1-1-lesson-2"],
    ["1.2", 1, "part-1-2-lesson-2"],
    ["1.2", 2, "part-1-2-lesson-3"],
    ["1.2", 3, "part-1-2-lesson-3"],
    ["2", 2, "part-2-lesson-4"],
    ["2", null, "part-2-lesson-1"],
  ] as const)("part %s, question %s -> %s", (part, question, step) => {
    expect(lessonForSignal(part, "QW-2-MISSQ", question)?.step).toBe(step);
  });
});
