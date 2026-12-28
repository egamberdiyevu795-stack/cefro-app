import { baselineOf, decodeSet, lesson6Passed, SET_IDS } from "./part1-1-practice";
import { piece } from "./part1-1-pieces";
import { msgs } from "./shared";
import { PART11_V2_NEW } from "./part1-1-v2-copy";
import type { LessonContext, LessonFlow } from "./types";

/**
 * Part 1.1, lesson 6 · Mashq va yakuniy sinov (3 sets, ~8 min): two practice sets with less help each time, then the
 * final test next to the lesson 2 answer. Each set = 3 questions as in the exam (one home, one daily life, one
 * preference), 5 s + 30 s each, one after another. Header “Mavzu 1/3”; progress is saved after each set. 1-day plan: only
 * the final test. Free, no AI scoring; where the browser cannot listen the student ticks the same rows.
 */

const skipOnOneDay = (ctx: LessonContext) => ctx.intro.exam.kind === "today" || ctx.intro.exam.kind === "tomorrow";

export { lesson6Passed };

/**
 * “Better than lesson 2” is only said when it is true: the final test passed, and lesson 2's answer had fewer strong
 * structures (or no answer to the question in its first sentence). With no lesson 2 answer (1-day plan) there is nothing to compare.
 */
export function beatsLesson2(ctx: Pick<LessonContext, "answers" | "finished">): boolean {
  const base = baselineOf(ctx);
  const final = decodeSet(ctx.answers[SET_IDS[3]]);
  return lesson6Passed(ctx) && !!base && !!final && (!base.first || final.reduce((n, a) => n + a.strong, 0) > base.strong);
}

export const PART11_LESSON_6: LessonFlow = {
  step: "part-1-1-lesson-6",
  title: "Part 1.1 · 7-dars",
  number: 6,
  // v2 (28 Dec): the last Part 1.1 lesson (the AI test moved to after lesson 2). On to Part 1.2 once Umid names the button.
  next: { href: PART11_V2_NEW.finalButton ? "/learn/part-1-2-lesson-0" : "/dashboard", small: { label: "To’liq baho olish: Part 1 mock", href: "/practice/mock" } },
  // P1.2-U3: the header says "Mavzu" (the default), as in Parts 1.2, 2 and 3.
  cardLabel: "Mavzu",
  screens: [
    {
      id: "p11-6-1",
      skip: skipOnOneDay,
      button: () => "Birinchi to’plam",
      items: () => [
        ...msgs("Endi hammasini birlashtiramiz: imtihondagidek 3 ta savol, ketma-ket."),
        {
          kind: "card",
          lines: [
            { text: "1 · Oson — 3 ta savol sizning 10 ta javobingizdan" },
            { text: "2 · O’rtacha — 1 tasi sizniki, 2 tasi yangi savol" },
            { text: "3 · Yakuniy sinov — imtihondagidek tasodifiy savollar" },
          ],
        },
        ...msgs("Har safar yordam kamayib boradi. Oxirgisi — xuddi imtihondagidek, deyarli yordamsiz."),
      ],
    },
    {
      id: "p11-6-s1",
      card: "oson",
      skip: skipOnOneDay,
      button: () => "Davom etish",
      later: true,
      laterHref: "/dashboard", // the lesson's next link now leads to lesson 7
      items: () => [piece({ type: "set6", set: 1 }, SET_IDS[1])],
    },
    {
      id: "p11-6-s2",
      card: "ortacha",
      skip: skipOnOneDay,
      button: () => "Davom etish",
      later: true,
      laterHref: "/dashboard", // the lesson's next link now leads to lesson 7
      items: () => [piece({ type: "set6", set: 2 }, SET_IDS[2])],
    },
    {
      id: "p11-6-final",
      card: "yakuniy",
      button: () => "Davom etish",
      items: () => [
        ...msgs("Endi yakuniy sinov. Savollar tasodifiy, ichida yangi savol ham bo’lishi mumkin. Unda formulani eslang: javob → tafsilot → sabab yoki fikr."),
        piece({ type: "set6", set: 3 }, SET_IDS[3]),
      ],
    },
    {
      id: "p11-6-result",
      card: "yakuniy",
      button: () => "Davom etish",
      retry: { label: "Qayta urinish", screenId: "p11-6-final", when: () => true },
      items: () => [...msgs("Mana natijangiz, 2-darsdagi birinchi javobingiz bilan yonma-yon:"), piece({ type: "compare6" })],
    },
    {
      id: "p11-6-done",
      finish: true,
      button: () => PART11_V2_NEW.finalButton || "Bosh sahifaga",
      retry: { label: "Yana urinish", screenId: "p11-6-final", when: (ctx) => !lesson6Passed(ctx) },
      // The first message depends on the final test (no claim the student hasn't just shown).
      items: (ctx) => [
        lesson6Passed(ctx)
          ? {
              kind: "msg",
              tone: "good",
              text: beatsLesson2(ctx) ? "✓ Tabriklayman! Part 1.1 darslari tugadi va natijangiz 2-darsdagidan yaxshiroq." : "✓ Tabriklayman! Part 1.1 darslari tugadi.",
            }
          : { kind: "msg", text: "Part 1.1 darslari tugadi. Ba’zi joylar hali qiyin: “!” belgili joylarni yana bir marta mashq qilib ko’ring." },
        ...msgs("Endi sizda Part 1.1 uchun to’liq usul bor: javob formulasi, 5 ta tuzilma, 10 ta o’z javobingiz va imtihon kuni qoidalari."),
      ],
    },
  ],
};
