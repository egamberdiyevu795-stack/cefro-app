import { describe, expect, it } from "vitest";
import { listSpeakingTasks } from "./index";
import { PART2_Q3_KIND, q3KindOfPrompt, q3KindOfTask } from "./part2-q3-kind";

describe("Part 2 cards tagged general / personal for Question 3", () => {
  it("every Part 2 card has a tag, and no tag is left over for a card that does not exist", () => {
    const ids = listSpeakingTasks().filter((t) => t.taskType === "long_turn").map((t) => t.id);
    for (const id of ids) expect(q3KindOfTask(id), id).not.toBeNull();
    expect(Object.keys(PART2_Q3_KIND).sort()).toEqual([...ids].sort());
  });

  it("a card tagged general asks about people, not about the student (no your / my / I / me in Q3; “Do you think …” is still an opinion)", () => {
    for (const t of listSpeakingTasks().filter((t) => t.taskType === "long_turn")) {
      const q3 = t.prompts[2];
      if (q3KindOfTask(t.id) === "general") expect(q3, t.id).not.toMatch(/\b(your|my|i|me)\b/i);
    }
  });

  it("is found from the Q3 text, and an unknown text has no tag", () => {
    expect(q3KindOfPrompt("Does money make people happier? Why or why not?")).toBe("general");
    expect(q3KindOfPrompt("Something else entirely")).toBeNull();
    expect(q3KindOfPrompt(undefined)).toBeNull();
  });
});
