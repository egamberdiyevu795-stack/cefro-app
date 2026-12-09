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
const PARTS = [
  { step: "part-1-1-lesson-7", prev: "part-1-1-lesson-6", map: PART11_MAP, steps: PART11_STEPS, start: PART11_LESSON7_START },
  { step: "part-1-2-lesson-7", prev: "part-1-2-lesson-6", map: PART12_MAP, steps: PART12_STEPS, start: PART12_LESSON7_START },
];

describe.each(PARTS)("$step", ({ step, prev, map, steps, start }) => {
  it("is on the map, tracked, and lesson 6's last button leads to it", () => {
    expect(map.at(-1)?.step).toBe(step);
    expect(steps.at(-1)).toBe(step);
    expect(isProgressStep(step)).toBe(true);
    const six = getLessonFlow(prev)!;
    expect(six.next.href).toBe(`/learn/${step}`);
    expect(six.screens.at(-1)?.button?.(ctx(false))).toBe("7-darsga o’tish");
  });

  it("has the roadmap minutes (1.1: 3; 1.2: none)", () => {
    expect(map.at(-1)?.minutes).toBe(step === "part-1-1-lesson-7" ? 3 : undefined);
  });

  it("owner switch off: the free self-check, no AI, a note that the AI score is not open yet", () => {
    const flow = getLessonFlow(step)!;
    const screens = flow.screens.filter((s) => !s.skip?.(ctx(false)));
    expect(screens).toHaveLength(3);
    const last = screens.at(-1)!;
    expect(last.finish).toBe(true);
    expect(last.button?.(ctx(false))).toBe("Bosh sahifaga");
    expect(JSON.stringify(last.items(ctx(false)))).toContain("AI bilan baholash hozircha ochiq emas");
    expect(flow.next.href).toBe("/dashboard");
  });

  it("owner switch on: the self-check is skipped and the last button starts the scored test", () => {
    const flow = getLessonFlow(step)!;
    const screens = flow.screens.filter((s) => !s.skip?.(ctx(true)));
    // Part 1.1 has one screen with the AI on (the start button); Part 1.2 keeps its two.
    expect(screens).toHaveLength(step === "part-1-1-lesson-7" ? 1 : 2);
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
