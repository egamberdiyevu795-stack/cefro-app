import { describe, expect, it } from "vitest";
import { lessonsMapHref } from "./part-map";

describe("lessonsMapHref", () => {
  it("opens the lessons map of the task's own part", () => {
    expect(lessonsMapHref({ part: 1, level: "A2" })).toBe("/learn?part=1.1");
    expect(lessonsMapHref({ part: 1, level: "B1" })).toBe("/learn?part=1.2");
    expect(lessonsMapHref({ part: 2, level: "B2" })).toBe("/learn");
    expect(lessonsMapHref({ part: 3, level: "C1" })).toBe("/learn/part-3");
  });
  it("falls back to the Darslar tab", () => {
    expect(lessonsMapHref({ part: 9, level: "B2" })).toBe("/lessons");
    expect(lessonsMapHref({ part: 1, level: "C1" })).toBe("/lessons");
  });
});
