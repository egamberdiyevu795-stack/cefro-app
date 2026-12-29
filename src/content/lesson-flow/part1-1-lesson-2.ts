import { FORMULA, MODEL_ANSWER, Q_FREE_TIME, decodeTake11, piece, take11Passed, type Part11MapState } from "./part1-1-pieces";
import { msgs } from "./shared";
import { newLine, PART11_V2_NEW } from "./part1-1-v2-copy";
import type { LessonContext, LessonFlow } from "./types";

/**
 * Part 1.1, lesson 2 · Javob formulasi (~4 min). v3, Umid 29 Dec (drawn and approved on the design canvas):
 *  0. who the lesson is for: a student who finds ideas easily skips straight to the free AI test (3-dars);
 *  1. the formula Javob → Sabab → Misol and one model answer (no learning by heart);
 *  2. "what's missing" (two sets when the first goes badly);
 *  then the free AI test (step part-1-1-lesson-7), where the student gives their own answer.
 * Cut: the cold answer without help, building the answer from chips, and saying the model answer from memory.
 * Every new Uzbek line is a DRAFT (marked) for Umid to rewrite.
 */

const MAP: Part11MapState = ["progress", undefined, undefined];
export const FORK_ID = "p11-2-fork";
/** Kept for saved progress and the tests of older answers: the lesson no longer has the spoken step. */
export const SAY_ID = "p11-2-say";
export const lesson2Passed = (ctx: Pick<LessonContext, "answers">): boolean => take11Passed(decodeTake11(ctx.answers[SAY_ID]));
const skipped = (ctx: LessonContext) => ctx.answers[FORK_ID] === "skip";

export const PART11_LESSON_2: LessonFlow = {
  step: "part-1-1-lesson-2",
  title: "Part 1.1 · 2-dars",
  number: 2,
  next: { href: "/learn/part-1-1-lesson-7", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p11-2-0",
      part11Map: MAP,
      button: () => "Davom etish",
      items: () => [
        // DRAFT
        ...msgs("Bu dars javob uchun g‘oya topishga qiynaladiganlar uchun (ko‘pincha B1). G‘oya topa olsangiz, darsni o‘tkazib, darhol bepul AI sinovdan o‘ting."),
        {
          kind: "choice",
          id: FORK_ID,
          advance: true,
          ordered: true,
          layout: "stack",
          options: [
            // DRAFT
            { id: "learn", label: "Nima deyishni bilmay qolaman", tag: "Formulani o‘rganamiz · ~4 daqiqa" },
            // DRAFT
            { id: "skip", label: "G‘oya topaman, bemalol gapiraman", tag: "Darhol bepul AI sinov" },
          ],
        },
      ],
    },
    {
      id: "p11-2-2",
      part11Map: MAP,
      skip: skipped,
      button: () => "Mashq qilish",
      items: () => [
        ...msgs("Endi har qanday Part 1.1 savoliga 3 ta gapda javob berish usuli:"),
        {
          kind: "card",
          title: "Javob formulasi",
          lines: [
            { text: "1 · Javob — savolga to’g’ridan-to’g’ri javob." },
            // DRAFT
            { text: "2 · Sabab — nega? (because…)" },
            // DRAFT
            { text: "3 · Misol — aniq misol (for example…)" },
          ],
        },
        piece({ type: "tagged", question: Q_FREE_TIME, sentences: MODEL_ANSWER }),
        ...msgs("3 ta gap taxminan 25 soniya. 30 soniyaga bemalol sig’adi."),
      ],
    },
    {
      id: "p11-2-3",
      part11Map: MAP,
      skip: skipped,
      button: () => "Keyingisi",
      items: () => [piece({ type: "quiz" }, "p11-2-quiz")],
    },
    {
      id: "p11-2-done",
      part11Map: MAP,
      finish: true,
      button: () => "3-darsga o’tish",
      items: (ctx) =>
        skipped(ctx)
          ? // DRAFT
            msgs(`Unda darhol bepul AI sinov: imtihondagidek 3 ta savol. Formulani eslab qoling: ${FORMULA.join(" → ")}.`)
          : [
              ...msgs(`Formulani daftaringizga yozing: ${FORMULA.join(" → ")}.`),
              // DRAFT
              ...msgs("Keyingi darsda o‘zingizning javobingizni AI baholaydi."),
              ...newLine(PART11_V2_NEW.lesson2Next),
            ],
    },
  ],
};
