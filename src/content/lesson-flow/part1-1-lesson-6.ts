import { decodeSet, lesson6Passed, SET_IDS } from "./part1-1-practice";
import { piece } from "./part1-1-pieces";
import { msgs } from "./shared";
import type { LessonContext, LessonFlow, Screen } from "./types";

/**
 * Part 1.1, lesson 6 · Mashq (3 sets, ~8 min): practice only (no grade, no comparison with lesson 2: the real grade is lesson 7).
 * Three sets with less help each time (Oson, O’rtacha, Qiyin); each set = 3 questions as in the exam (one home, one daily life,
 * one preference), 5 s + 30 s each, one after another, and a result screen per set. Header “Mavzu 1/3”; progress is saved
 * after each set. 1-day plan: only the hard set. Free, no AI scoring; where the browser cannot listen the student ticks the same rows.
 */

const skipOnOneDay = (ctx: LessonContext) => ctx.intro.exam.kind === "today" || ctx.intro.exam.kind === "tomorrow";

export { lesson6Passed, decodeSet };

const setScreens = (n: 1 | 2): Screen[] => [
  {
    id: SET_IDS[n],
    card: n === 1 ? "oson" : "ortacha",
    skip: skipOnOneDay,
    button: () => "Davom etish",
    later: true,
    laterHref: "/dashboard", // the lesson's next link now leads to lesson 7
    items: () => [piece({ type: "set6", set: n }, SET_IDS[n])],
  },
  {
    id: `p11-6-r${n}`,
    card: n === 1 ? "oson" : "ortacha",
    skip: skipOnOneDay,
    button: () => "Davom etish",
    retry: { label: "Qayta urinish", screenId: SET_IDS[n], when: () => true },
    items: () => [piece({ type: "result6", set: n })],
  },
];

export const PART11_LESSON_6: LessonFlow = {
  step: "part-1-1-lesson-6",
  title: "Part 1.1 · 6-dars",
  number: 6,
  next: { href: "/learn/part-1-1-lesson-7", small: { label: "To’liq baho olish: Part 1 mock", href: "/practice/mock" } },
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
            { text: "3 · Qiyin — hammasi yangi savol, deyarli yordamsiz" },
          ],
        },
        ...msgs("Har safar yordam kamayib boradi. Oxirgisi xuddi imtihondagidek."),
      ],
    },
    ...setScreens(1),
    ...setScreens(2),
    {
      id: "p11-6-4",
      card: "qiyin",
      button: () => "Davom etish",
      items: () => msgs("Endi 3-to’plam: savollar yangi. Formulani eslang: Javob → Sabab → Misol."),
    },
    {
      id: SET_IDS[3],
      card: "qiyin",
      button: () => "Davom etish",
      items: () => [piece({ type: "set6", set: 3 }, SET_IDS[3])],
    },
    {
      id: "p11-6-r3",
      card: "qiyin",
      button: () => "Davom etish",
      retry: { label: "Qayta urinish", screenId: SET_IDS[3], when: () => true },
      items: () => [piece({ type: "result6", set: 3 })],
    },
    {
      id: "p11-6-done",
      finish: true,
      button: () => "7-darsga o’tish",
      retry: { label: "Yana urinish", screenId: SET_IDS[3], when: (ctx) => !lesson6Passed(ctx) },
      // The first message depends on the hard set (no claim the student hasn't just shown).
      items: (ctx) => [
        lesson6Passed(ctx)
          ? { kind: "msg", tone: "good", text: "✓ Zo’r! Mashq tugadi. Endi yakuniy sinovga tayyorsiz." }
          : { kind: "msg", text: "Mashq tugadi. Ba’zi joylar hali qiyin: “!” belgili joylarni yana bir marta mashq qilib ko’ring." },
        ...msgs("Endi sizda Part 1.1 uchun to’liq usul bor: Javob → Sabab → Misol formulasi, 3 ta tuzilma, 10 ta o’z javobingiz va imtihon kuni qoidalari."),
      ],
    },
  ],
};
