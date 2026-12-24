import { describe, expect, it } from "vitest";
import { LESSON_FLOWS } from "./index";
import { REMAINING_LESSON_MINUTES } from "./exam-plan";
import { PART11_MAP, PART12_MAP, PART2_MAP, mapStates, minutesLeft, previousLesson, timeLeftText } from "./map";

describe("the Darslar map", () => {
  it("lists every Part 2 lesson flow, in order (0–9, lesson 3 in two parts)", () => {
    expect(PART2_MAP.map((l) => l.step)).toEqual(LESSON_FLOWS.filter((f) => f.step.startsWith("part-2")).map((f) => f.step));
  });

  it("done / current / next: the first unfinished lesson is current, even after a gap", () => {
    expect(mapStates({})).toEqual(["current", ...Array(PART2_MAP.length - 1).fill("next")]);
    const s = mapStates({ "part-2-lesson-0": 1, "part-2-lesson-1": 1, "part-2-lesson-3a": 1 });
    expect(s.slice(0, 5)).toEqual(["done", "done", "current", "done", "next"]);
  });

  it("‹ on a first screen opens the previous lesson; none before lesson 0", () => {
    expect(previousLesson("part-2-lesson-0")).toBeNull();
    expect(previousLesson("intro")).toBeNull();
    expect(previousLesson("part-2-lesson-3b")).toBe("part-2-lesson-3a");
    expect(previousLesson("part-2-lesson-4")).toBe("part-2-lesson-3b");
  });

  it("lesson times (1 Dec): 2 · 3 · 12 · 10 · 10 · 12 · 4 · (6 varies) · 5 · 5; lesson 8 is the free “Yakuniy sinov”", () => {
    expect(PART2_MAP.map((l) => l.minutes)).toEqual([2, 3, 12, 10, 10, 12, 4, 10, undefined, 5, 5]);
    expect(PART2_MAP.slice(-4).map(({ step, label, title }) => ({ step, label, title }))).toEqual([
      { step: "part-2-lesson-bridge", label: "6-dars", title: "Ko’prik topish" },
      { step: "part-2-lesson-6", label: "7-dars", title: "Mashq" },
      { step: "part-2-lesson-7", label: "8-dars", title: "Imtihon kuni qoidalari" },
      { step: "part-2-lesson-8", label: "9-dars", title: "Yakuniy sinov" },
    ]);
    expect(REMAINING_LESSON_MINUTES).toBe(60);
    expect(PART2_MAP.at(-1)).toMatchObject({ step: "part-2-lesson-8", title: "Yakuniy sinov" });
  });
});

describe("time left on the Darslar maps", () => {
  it("adds the roadmap minutes of unfinished lessons; lessons without a time (the scored test) are left out", () => {
    expect(minutesLeft({}, [PART11_MAP])).toBe(43);
    expect(minutesLeft({}, [PART11_MAP, PART12_MAP])).toBe(85);
    expect(minutesLeft({ "part-1-1-lesson-4a": 1, "part-1-1-lesson-4b": 1, "part-1-1-lesson-7": 1 }, [PART11_MAP])).toBe(28);
    expect(minutesLeft(Object.fromEntries(PART11_MAP.map((l) => [l.step, 1])), [PART11_MAP])).toBe(0);
  });

  it("rounds to the nearest 5 minutes, at least 5, and says hours past 60", () => {
    expect(timeLeftText(0)).toBeNull();
    expect(timeLeftText(1)).toBe("~5 daqiqa qoldi");
    expect(timeLeftText(46)).toBe("~45 daqiqa qoldi");
    expect(timeLeftText(73)).toBe("~1 soat 15 daqiqa qoldi");
    expect(timeLeftText(96)).toBe("~1 soat 35 daqiqa qoldi");
    expect(timeLeftText(118)).toBe("~2 soat qoldi");
  });
});
