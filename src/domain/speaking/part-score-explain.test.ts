import { describe, expect, it } from "vitest";
import { explainPartScore, PART_MAX, RAW_MAX } from "./part-score-explain";

describe("explainPartScore", () => {
  it("the four maxima make the official 21", () => expect(Object.values(PART_MAX).reduce((a, b) => a + b, 0)).toBe(RAW_MAX));

  it("3 / 5 in Part 1.1: every part like this is raw 12.5 → 47 / 75 (B1); +1 mark ≈ +3 here (13.5 → 50)", () => {
    expect(explainPartScore("1.1", 3)).toEqual({ part: "1.1", band: 3, max: 5, perPoint: 3, projected: { score: 47, level: "B1" } });
  });

  it("the top mark has no step up and projects to 75 (C1); Part 3 uses its maximum of 6", () => {
    expect(explainPartScore("2", 5)).toMatchObject({ perPoint: null, projected: { score: 75, level: "C1" } });
    expect(explainPartScore("3", 6)).toMatchObject({ max: 6, perPoint: null, projected: { score: 75 } });
    expect(explainPartScore("3", 3)).toMatchObject({ projected: { score: 42, level: "B1" } }); // raw 10.5
  });

  it("0 projects to 0; bands off the grid are refused", () => {
    expect(explainPartScore("1.2", 0)).toMatchObject({ projected: { score: 0, level: "Below B1" } });
    expect(explainPartScore("1.1", 6)).toBeNull();
    expect(explainPartScore("1.1", 2.5)).toBeNull();
    expect(explainPartScore("1.1", -1)).toBeNull();
  });
});
