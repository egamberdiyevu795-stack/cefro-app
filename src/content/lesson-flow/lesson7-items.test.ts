import { describe, expect, it } from "vitest";
import { LESSON7_AI_LINE, lesson7Items } from "./lesson7-items";
import { PART2_LESSON_8, PART2_LESSON7_START } from "./part2-lesson-8";
import { PART3_LESSON_6, PART3_LESSON7_START } from "./part3-lesson-6";
import type { LessonContext } from "./types";

/* Owner, 14 Dec: the last lesson of Part 2 and Part 3 gives one free scored test, like Part 1.1 / 1.2 lesson 7. */
const ctx = (state?: "ai" | "used" | "limit" | "unavailable") => ({ lesson7State: state, lesson6: { practised: ["goal"] } }) as unknown as LessonContext;
const last = <T extends { screens: readonly { finish?: boolean }[] }>(flow: T) => flow.screens.find((s) => s.finish)!;

describe("last lesson's free scored test, Part 2 and Part 3", () => {
  it("says that trying again costs money only when it does (27 Dec)", () => {
    const texts = (c: object, part: "2" | "3") => lesson7Items(c as never, part).map((i) => (i.kind === "msg" ? i.text : ""));
    for (const part of ["2", "3"] as const) {
      expect(texts({ lesson7State: "ai", lesson7PaidNext: true }, part)).toEqual([LESSON7_AI_LINE[part], "Keyingi AI tekshiruvlar pullik."]);
      expect(texts({ lesson7State: "ai", lesson7PaidNext: false }, part)).toEqual([LESSON7_AI_LINE[part]]);
      expect(texts({ lesson7State: "used", lesson7PaidNext: true }, part)).not.toContain("Keyingi AI tekshiruvlar pullik.");
    }
  });
  it("the last button starts the test only when it is open", () => {
    for (const [flow, otherwise] of [[PART2_LESSON_8, "7-darsga o’tish"], [PART3_LESSON_6, "Bosh sahifaga"]] as const) {
      const screen = last(flow) as unknown as { button: (c: LessonContext) => string };
      expect(screen.button(ctx("ai"))).toBe("Sinovni boshlash");
      expect(screen.button(ctx("used"))).toBe(otherwise);
      expect(screen.button(ctx())).toBe(otherwise);
    }
  });

  it("Part 2 scores the final card the student just answered; Part 3 a real bank topic", () => {
    expect(PART2_LESSON_8.finishHref?.(ctx("ai"))).toBe(PART2_LESSON7_START(ctx("ai")));
    expect(PART2_LESSON7_START(ctx("ai"))).toBe("/practice/speaking/b2-part2-important-decision?lesson=7");
    expect(PART2_LESSON_8.finishHref?.(ctx("used"))).toBeUndefined();
    expect(PART3_LESSON7_START).toBe("/practice/part3/c1-part3-smartphones-under-14?lesson=7");
  });

  it("says why there is no scored test, one line for every state", () => {
    expect(lesson7Items(ctx("ai"), "2")).toEqual([{ kind: "msg", text: LESSON7_AI_LINE["2"] }]);
    expect(lesson7Items(ctx("ai"), "3")).toEqual([{ kind: "msg", text: LESSON7_AI_LINE["3"] }]);
    expect(lesson7Items(ctx(), "2")).toEqual([]);
    expect(lesson7Items(ctx("used"), "2")).toHaveLength(1);
    expect(lesson7Items(ctx("limit"), "3")).toHaveLength(1);
    expect(lesson7Items(ctx("unavailable"), "3")[0]).toMatchObject({ kind: "card" });
  });
});
