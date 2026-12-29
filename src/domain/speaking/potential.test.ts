import { describe, expect, it } from "vitest";
import q13 from "@/server/evaluation/rubrics/multilevel_q1_3.json";
import q46 from "@/server/evaluation/rubrics/multilevel_q4_6.json";
import q7 from "@/server/evaluation/rubrics/multilevel_q7.json";
import q8 from "@/server/evaluation/rubrics/multilevel_q8.json";
import { reachOf, studentRank } from "./potential";

describe("what a level can reach in each part", () => {
  it("is the rubrics' own language caps", () => {
    const caps = { "1.1": q13, "1.2": q46, "2": q7, "3": q8 } as const;
    for (const [part, rubric] of Object.entries(caps)) {
      for (const [level, cap] of Object.entries(rubric.scoring.language_cap)) {
        if (level === "above_C1") continue; // Part 3's sixth point is never promised
        const rank = studentRank([level, level])!;
        expect(reachOf(part as keyof typeof caps, rank), `${part} ${level}`).toBe(cap);
      }
    }
  });

  it("needs a level shown twice", () => {
    expect(studentRank(["A2", "B1", "B2", "C1"])).toBe(4);
    expect(studentRank(["B1", "B1", "C1"])).toBe(3);
    expect(studentRank(["C1", undefined])).toBeNull();
  });
});
