import { BREAKFAST_ANSWER, BUILD_SENTENCES, FORMULA, Q_BREAKFAST, Q_FREE_TIME, decodeTake11, piece, question, take11Passed, type Part11MapState } from "./part1-1-pieces";
import { msgs } from "./shared";
import { newLine, PART11_V2_NEW } from "./part1-1-v2-copy";
import type { LessonContext, LessonFlow } from "./types";

/**
 * Part 1.1, lesson 2 · Javob formulasi (~6 min). The student speaks in the first 30 seconds (a cold answer, no judgment),
 * then learns the formula. The answer map shows 1-SAVOL in progress from here. v2 (28 Dec): the free AI test (step
 * part-1-1-lesson-7, shown as 3-dars) comes next.
 */

const MAP: Part11MapState = ["progress", undefined, undefined];
export const BASELINE_ID = "p11-2-base";
export const SAY_ID = "p11-2-say";
export const lesson2Passed = (ctx: Pick<LessonContext, "answers">): boolean => take11Passed(decodeTake11(ctx.answers[SAY_ID]));

export const PART11_LESSON_2: LessonFlow = {
  step: "part-1-1-lesson-2",
  title: "Part 1.1 · 2-dars",
  number: 2,
  next: { href: "/learn/part-1-1-lesson-7", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p11-2-1",
      part11Map: MAP,
      button: () => "Davom etish",
      items: () => [
        ...msgs("Avval hech qanday yordamsiz bitta savolga javob bering. Bu sizning boshlang’ich javobingiz: oxirgi darsda u bilan solishtiramiz."),
        question(Q_FREE_TIME),
        piece({ type: "baseline", question: Q_FREE_TIME, watch: ["free time"] }, BASELINE_ID),
      ],
    },
    {
      id: "p11-2-2",
      part11Map: MAP,
      button: () => "Mashq qilish",
      items: () => [
        ...msgs("Endi har qanday Part 1.1 savoliga 3 ta gapda javob berish usuli:"),
        {
          kind: "card",
          title: "Javob formulasi",
          lines: [
            { text: "1 · Javob — savolga to’g’ridan-to’g’ri javob." },
            { text: "2 · Tafsilot — qanday? qachon? kim bilan?" },
            { text: "3 · Sabab yoki fikr — nega? sizga qanday?" },
          ],
        },
        piece({ type: "tagged", question: Q_BREAKFAST, sentences: BREAKFAST_ANSWER }),
        ...msgs("3 ta gap taxminan 25 soniya. 30 soniyaga bemalol sig’adi."),
      ],
    },
    {
      id: "p11-2-3",
      part11Map: MAP,
      button: () => "Keyingisi",
      items: () => [piece({ type: "quiz" }, "p11-2-quiz")],
    },
    {
      id: "p11-2-4a",
      part11Map: MAP,
      button: () => "Davom etish",
      items: () => [...msgs("Endi 1-savolga qaytamiz. Gaplarni formula tartibida tering:"), question(Q_FREE_TIME), piece({ type: "build" }, "p11-2-build"), ...msgs("Yaxshilab qarab oling: keyingi qadamda bu javobni yoddan aytasiz.")],
    },
    {
      id: "p11-2-4b",
      part11Map: MAP,
      button: () => "Davom etish",
      items: () => [
        ...msgs("Endi javobingizni yoddan ayting, xuddi imtihondagidek: 5 soniya tayyorlanish, 30 soniya gapirish. Formula pastda turibdi."),
        question(Q_FREE_TIME),
        piece({ type: "say", question: Q_FREE_TIME, watch: ["free time"], sentences: BUILD_SENTENCES }, SAY_ID),
      ],
    },
    {
      id: "p11-2-done",
      part11Map: MAP,
      finish: true,
      button: () => "3-darsga o’tish",
      retry: { label: "Yana urinish", screenId: "p11-2-4b", when: (ctx) => !lesson2Passed(ctx) },
      // The first message depends on the 2.4 result (no claim the student hasn't just shown).
      items: (ctx) => [
        lesson2Passed(ctx)
          ? { kind: "msg", tone: "good", text: "✓ Tabriklayman! Endi har qanday savolga 3 ta gapda javob bera olasiz." }
          : { kind: "msg", text: "Formulani o’rgandingiz. Hali to’liq chiqmadi, bu normal holat: yana bir marta urinib ko’ring yoki keyingi darslarda mashq qilamiz." },
        ...msgs(`Formulani daftaringizga yozing: ${FORMULA.join(" → ")}.`),
        // v2 (28 Dec): the next lesson is the free AI test, not the structures.
        ...newLine(PART11_V2_NEW.lesson2Next),
      ],
    },
  ],
};
