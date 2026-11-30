import { describe, expect, it } from "vitest";
import { LESSON_FLOWS } from "./index";
import { PART2_MAP, mapStates, previousLesson } from "./map";

describe("the Darslar map", () => {
  it("lists every Part 2 lesson flow, in order (0–8, lesson 3 in two parts)", () => {
    expect(PART2_MAP.map((l) => l.step)).toEqual(LESSON_FLOWS.filter((f) => f.step !== "intro").map((f) => f.step));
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
});
