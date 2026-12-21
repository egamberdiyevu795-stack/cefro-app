import { describe, expect, it } from "vitest";
import { LESSON_FLOWS } from "@/content/lesson-flow";
import { invitesAfter } from "./lesson-invite";

const steps = LESSON_FLOWS.map((f) => f.step);

describe("invitesAfter", () => {
  it("lessons 2 and 4 and the last of each part", () => {
    const shown = steps.filter((s) => invitesAfter(s, steps));
    expect(shown).toContain("part-1-1-lesson-2");
    expect(shown).toContain("part-1-1-lesson-4b"); // the end of lesson 4, not its first half
    expect(shown).not.toContain("part-1-1-lesson-4a");
    expect(shown).toContain("part-1-2-lesson-7");
    expect(shown).toContain("part-2-lesson-8");
    expect(shown).not.toContain("part-2-lesson-7");
    expect(shown).not.toContain("part-1-1-lesson-1");
  });

  it("never the intro or a lettered or named lesson", () => {
    expect(invitesAfter("intro", steps)).toBe(false);
    expect(invitesAfter("part-2-lesson-3a", steps)).toBe(false);
    expect(invitesAfter("part-2-lesson-bridge", steps)).toBe(false);
  });

  it("at most three per part", () => {
    for (const part of ["part-1-1", "part-1-2", "part-2", "part-3"]) {
      expect(steps.filter((s) => s.startsWith(`${part}-lesson-`) && invitesAfter(s, steps)).length).toBeLessThanOrEqual(3);
    }
  });
});
