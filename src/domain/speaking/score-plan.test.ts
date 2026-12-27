import { describe, expect, it } from "vitest";
import { B2_POINTS, DEFAULT_PLAN, PLAN_MAX, parsePlan, planText, scoreOfPlan, stepPlan } from "./score-plan";

describe("score plan", () => {
  it("starts at 54 (B2) with one point to spare", () => {
    expect(PLAN_MAX).toBe(21);
    expect(B2_POINTS).toBe(14);
    expect(scoreOfPlan(DEFAULT_PLAN)).toEqual({ raw: 15, score: 54, level: "B2", spare: 1 });
  });
  it("one point less is the B2 border, two less is B1, full marks is C1", () => {
    expect(scoreOfPlan([5, 4, 3, 2])).toEqual({ raw: 14, score: 51, level: "B2", spare: 0 });
    expect(scoreOfPlan([5, 4, 3, 1])).toEqual({ raw: 13, score: 49, level: "B1", spare: -1 });
    expect(scoreOfPlan([5, 5, 5, 6])).toEqual({ raw: 21, score: 75, level: "C1", spare: 7 });
    expect(scoreOfPlan([0, 0, 0, 0])).toEqual({ raw: 0, score: 0, level: "Below B1", spare: -14 });
  });
  it("a step never leaves the part's range", () => {
    expect(stepPlan(DEFAULT_PLAN, 0, 1)).toEqual([5, 4, 3, 3]);
    expect(stepPlan([0, 4, 3, 3], 0, -1)).toEqual([0, 4, 3, 3]);
    expect(stepPlan([5, 4, 3, 5], 3, 1)).toEqual([5, 4, 3, 6]);
  });
  it("reads back what it keeps, and nothing else", () => {
    expect(parsePlan(planText([5, 4, 3, 6]))).toEqual([5, 4, 3, 6]);
    for (const bad of ["6-4-3-3", "5-4-3-7", "5-4-3", "", null, 5, "5-4-3-3-1"]) expect(parsePlan(bad)).toBeNull();
  });
});
