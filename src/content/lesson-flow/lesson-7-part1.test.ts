import { describe, expect, it } from "vitest";
import { getLessonFlow, type LessonContext } from "./index";
import { PART11_MAP, PART12_MAP } from "./map";
import { PART11_LESSON7_START } from "./part1-1-lesson-7";
import { PART12_LESSON7_START, PART12_LESSON7_TASK } from "./part1-2-lesson-7";
import { PART11_STEPS } from "./part1-1-pieces";
import { PART12_STEPS } from "./part1-2-pieces";
import { getSpeakingTask } from "@/content/speaking";
import { isProgressStep } from "@/domain/lessons/progress";

const ctx = (lesson7Ai: boolean): LessonContext => ({ intro: { exam: { kind: "none" } }, details: {}, extras: {}, roundPeeks: {}, answers: {}, mistakes: {}, lesson7Ai }) as unknown as LessonContext;
// v2 (28 Dec): Part 1.1's test comes after lesson 2 (shown as 3-dars), Part 1.2's after lesson 4 (5-dars); each leads on.
const PARTS = [
  { step: "part-1-1-lesson-7", prev: "part-1-1-lesson-2", prevButton: "3-darsga o’tish", at: 3, map: PART11_MAP, steps: PART11_STEPS, start: PART11_LESSON7_START, offButton: "4-darsga o’tish", offNext: "/learn/part-1-1-lesson-3" },
  { step: "part-1-2-lesson-7", prev: "part-1-2-lesson-4", prevButton: "5-darsga o’tish", at: 5, map: PART12_MAP, steps: PART12_STEPS, start: PART12_LESSON7_START, offButton: "6-darsga o’tish", offNext: "/learn/part-1-2-lesson-5" },
];

describe.each(PARTS)("$step", ({ step, prev, prevButton, at, map, steps, start, offButton, offNext }) => {
  it("is on the map, tracked, and the lesson before leads to it", () => {
    expect(map.at(at)?.step).toBe(step);
    expect(steps.at(at)).toBe(step);
    expect(isProgressStep(step)).toBe(true);
    const before = getLessonFlow(prev)!;
    expect(before.next.href).toBe(`/learn/${step}`);
    expect(before.screens.at(-1)?.button?.(ctx(false))).toBe(prevButton);
  });

  it("has no roadmap minutes (the roadmap gives none)", () => {
    expect(map.at(at)?.minutes).toBeUndefined();
  });

  it("owner switch off: the free self-check, no AI, a note that the AI score is not open yet", () => {
    const flow = getLessonFlow(step)!;
    const screens = flow.screens.filter((s) => !s.skip?.(ctx(false)));
    expect(screens).toHaveLength(3);
    const last = screens.at(-1)!;
    expect(last.finish).toBe(true);
    expect(last.button?.(ctx(false))).toBe(offButton);
    expect(JSON.stringify(last.items(ctx(false)))).toContain("AI bilan baholash hozircha ochiq emas");
    expect(flow.next.href).toBe(offNext);
  });

  it("owner switch on: the self-check is skipped and the last button starts the scored test", () => {
    const flow = getLessonFlow(step)!;
    const screens = flow.screens.filter((s) => !s.skip?.(ctx(true)));
    expect(screens).toHaveLength(2);
    expect(screens.at(-1)!.button?.(ctx(true))).toBe("Sinovni boshlash");
    expect(start).toContain("?lesson=7");
  });

  it("shows no price or payment text", () => {
    const flow = getLessonFlow(step)!;
    for (const on of [false, true]) {
      const text = JSON.stringify(flow.screens.flatMap((s) => [s.button?.(ctx(on)), ...s.items(ctx(on))]));
      expect(text).not.toMatch(/so’m|\$|narx|to’lov|paket|kredit/i);
    }
  });
});

describe("Part 1.2 lesson 7 task", () => {
  it("is pair F, car vs public transport, a real Part 1.2 task", () => {
    expect(PART12_LESSON7_TASK).toBe("b1-part1-2-car-or-public-transport");
    const task = getSpeakingTask(PART12_LESSON7_TASK);
    expect(task?.part).toBe(1);
    expect(task?.level).toBe("B1");
  });
});
