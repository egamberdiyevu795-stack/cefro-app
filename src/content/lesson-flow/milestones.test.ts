import { describe, expect, it } from "vitest";
import { LESSON_KEYS } from "@/domain/part2/ladder";
import { getLessonFlow, type LessonContext } from "./index";
import { HONEST_MILESTONE } from "./shared";

const base: LessonContext = {
  intro: { exam: { kind: "days", days: 7, minutesPerDay: 10 } },
  details: {},
  extras: {},
  roundPeeks: {},
  answers: {},
  mistakes: {},
};

const end = (step: string) => getLessonFlow(step)!.screens.at(-1)!;
const message = (step: string, ctx: LessonContext) => end(step).items(ctx).find((item) => item.kind === "msg" && (item.text === HONEST_MILESTONE || item.text.includes("ishonch bilan boshlay olasiz") || item.text.startsWith("Eng muhim qism tayyor!") || item.text.startsWith("Hikoyangiz to’liq tayyor!") || item.text.startsWith("Tabriklayman! Javobingiz to’liq") || item.text.startsWith("Zo’r! Bitta javob")));
const retryId = (step: string, ctx: LessonContext) => {
  const id = end(step).retry!.screenId;
  return typeof id === "function" ? id(ctx) : id;
};

describe("honest Part 2 milestones", () => {
  const cases: Array<{ step: string; claim: string; pass: (ctx: LessonContext) => LessonContext; fail: (ctx: LessonContext) => LessonContext; target: string }> = [
    {
      step: "part-2-lesson-2",
      claim: "Endi istalgan Part 2 mavzusini ishonch bilan boshlay olasiz, va 2 daqiqangizning 15 soniyasi allaqachon tayyor!",
      pass: (ctx) => ({ ...ctx, roundPeeks: { 3: 0 } }),
      fail: (ctx) => ({ ...ctx, roundPeeks: { 3: 1 } }),
      target: "l2-7",
    },
    {
      step: "part-2-lesson-3b",
      claim: "Eng muhim qism tayyor! Ballni ko’taradigan barcha grammatika endi sizda.",
      pass: (ctx) => ({ ...ctx, roundPeeks: { 3: 0 } }),
      fail: (ctx) => ({ ...ctx, roundPeeks: { 3: 2 } }),
      target: "l3b-4",
    },
    {
      step: "part-2-lesson-4",
      claim: "Hikoyangiz to’liq tayyor! 1 daqiqa 30 soniya.",
      pass: (ctx) => ({ ...ctx, roundPeeks: { 3: 0, 5: 0 } }),
      fail: (ctx) => ({ ...ctx, roundPeeks: { 3: 0, 5: 1 } }),
      target: "l4-6",
    },
    {
      step: "part-2-lesson-5",
      claim: "Tabriklayman! Javobingiz to’liq: 2 daqiqa.",
      pass: (ctx) => ({ ...ctx, answers: { "q3-speak": "passed" } }),
      fail: (ctx) => ({ ...ctx, answers: { "q3-speak": "not-passed" } }),
      target: "l5-3",
    },
    {
      step: "part-2-lesson-6",
      claim: "Zo’r! Bitta javob bilan 2 xil darajadagi savollarga javob berdingiz.",
      pass: (ctx) => ({ ...ctx, practice: Object.fromEntries(LESSON_KEYS.map((key) => [key, 120])) }),
      fail: (ctx) => ({ ...ctx, practice: Object.fromEntries(LESSON_KEYS.slice(1).map((key) => [key, 120])) }),
      target: "l6-failing-speak",
    },
  ];

  for (const item of cases) {
    it(`${item.step}: passed shows only the claim; failed or missing evidence is honest and retryable`, () => {
      const screen = end(item.step);
      const passed = item.pass(base);
      const passedMessage = message(item.step, passed)!;
      expect(passedMessage).toMatchObject({ kind: "msg", tone: "good", text: item.claim });
      expect(screen.retry!.when(passed)).toBe(false);

      for (const failed of [item.fail(base), base]) {
        expect(message(item.step, failed)).toEqual({ kind: "msg", text: HONEST_MILESTONE });
        expect(screen.retry!.label).toBe("Yana urinish");
        expect(screen.retry!.when(failed)).toBe(true);
        const expectedTarget = item.step === "part-2-lesson-4" ? (failed.roundPeeks[3] === 0 ? "l4-6" : "l4-5") : item.target;
        expect(retryId(item.step, failed)).toBe(expectedTarget);
        expect(screen.button!(failed)).toBeDefined();
      }
    });
  }

  it("lesson 4 retries the flip only when its END round passed", () => {
    const screen = end("part-2-lesson-4");
    const ctx = { ...base, roundPeeks: { 3: 0, 5: 1 } };
    expect(screen.retry!.when(ctx)).toBe(true);
    expect(retryId("part-2-lesson-4", ctx)).toBe("l4-6");
    expect(retryId("part-2-lesson-4", { ...base, roundPeeks: { 3: 1, 5: 0 } })).toBe("l4-5");
  });

  it("Part 2 has only three separate one-question choice tasks, so section 8 has nothing to build", () => {
    const lesson1 = getLessonFlow("part-2-lesson-1")!;
    const choiceScreens = lesson1.screens.flatMap((screen) => {
      const choices = screen.items(base).filter((item) => item.kind === "choice");
      return choices.length ? [{ screen: screen.id, count: choices.length }] : [];
    });
    expect(choiceScreens).toHaveLength(3);
    expect(choiceScreens.every(({ count }) => count === 1)).toBe(true);
    expect(lesson1.screens.flatMap((screen) => screen.items(base)).filter((item) => item.kind === "choice")).toHaveLength(3);
  });
});
