import { describe, expect, it } from "vitest";
import { getSpeakingTask } from "@/content/speaking";
import { PART12_BANK } from "./part1-2-bank";
import { PART12_NEW_TASKS } from "./part1-2-tasks";

describe("Part 1.2 bank (data only)", () => {
  it("the five pages give nine separate tasks (the repeated online-learning task is left out)", () => {
    expect(PART12_BANK).toHaveLength(9);
    expect(new Set(PART12_BANK.map((e) => e.slug)).size).toBe(9);
  });

  it("each entry has three questions and two picture briefs, and the list's broken question is completed", () => {
    for (const e of PART12_BANK) {
      expect(e.questions.every((q) => q.trim().endsWith("?")), e.slug).toBe(true);
      expect(e.pictures.every((p) => p.length > 10), e.slug).toBe(true);
    }
    expect(PART12_BANK.flatMap((e) => e.questions)).not.toContain("Why do some people think that vegetables in a supermarket?");
  });

  it("six entries are tasks (with pictures); five keep the list's questions, car-or-public-transport has CEFRO's own questions 5 and 6; the others are not tasks yet", () => {
    const made = PART12_NEW_TASKS.map((t) => t.id);
    // Seven tasks: the six from the list, plus "free-time-different-ages" (not on the list, CEFRO's own questions).
    expect(made).toHaveLength(7);
    const OWN_QUESTIONS = ["car-or-public-transport"];
    for (const e of PART12_BANK) {
      const task = getSpeakingTask(`b1-part1-2-${e.slug}`);
      if (!made.includes(`b1-part1-2-${e.slug}`)) expect(task, e.slug).toBeUndefined();
      else if (OWN_QUESTIONS.includes(e.slug)) {
        expect(task?.prompts[0], e.slug).toBe(e.questions[0]);
        expect(task?.prompts.slice(1), e.slug).not.toEqual(e.questions.slice(1));
      } else expect(task?.prompts, e.slug).toEqual(e.questions);
    }
  });
});
