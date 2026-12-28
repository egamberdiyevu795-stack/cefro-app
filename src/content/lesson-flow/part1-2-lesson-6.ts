import { DRILL_ID, DRILL_QUESTIONS, LESSON6_TASK_IDS, decodeFull, finalPassed, lesson4Result, piece, type Part12MapState } from "./part1-2-pieces";
import { msgs } from "./shared";
import type { LessonContext, LessonFlow } from "./types";

/**
 * Part 1.2, lesson 6 · Mashq va yakuniy sinov (3 tasks, ~12 min): two practice tasks with less help each time (D easy,
 * E normal), then the final test (G), compared with lesson 4. Header “Mavzu 1/3” and a 3-segment progress bar (one card
 * per task); the answer map starts again for each task (it is drawn inside the task); progress is kept after each task.
 * 1-day plan: only the final test. Between the second task and the final test: "Tezkor savollar", six qo’shimcha savollar
 * (no pictures, no card of its own: the counter stays "Mavzu 1/3 … 3/3" on the three picture tasks).
 */

const DONE: Part12MapState = ["done", "done", "done"];
const skipOnOneDay = (ctx: LessonContext) => ctx.intro.exam.kind === "today" || ctx.intro.exam.kind === "tomorrow";

/** The 6.4 milestone: every row of the final test ✓ or better than in lesson 4. */
export const lesson6Passed = (ctx: LessonContext): boolean => finalPassed(decodeFull(ctx.answers[LESSON6_TASK_IDS.final]), lesson4Result(ctx));

export const PART12_LESSON_6: LessonFlow = {
  step: "part-1-2-lesson-6",
  title: "Part 1.2 · 7-dars",
  number: 6,
  cardLabel: "Mavzu",
  // v2 (28 Dec): the last Part 1.2 lesson (the AI test moved to after lesson 4).
  next: { href: "/dashboard", small: { label: "To’liq baho olish: Part 1 mock", href: "/practice/mock" } },
  screens: [
    {
      id: "p12-6-1",
      skip: skipOnOneDay,
      button: () => "Birinchi mavzu",
      items: () => [
        ...msgs("Endi skelet va qoliplarni har xil rasmlarda sinaymiz. Har birida imtihondagidek: 3 ta savol, ketma-ket."),
        {
          kind: "card",
          lines: [{ text: "1 · Oson — healthy vs fast food" }, { text: "2 · O’rtacha — online vs classroom learning" }, { text: "3 · Yakuniy sinov — reading vs watching TV" }],
        },
        ...msgs("Har safar yordam kamayib boradi. Oxirgi mavzu — yakuniy sinov: xuddi imtihondagidek, deyarli yordamsiz."),
      ],
    },
    {
      id: "p12-6-oson",
      card: "oson",
      skip: skipOnOneDay,
      button: () => "Davom etish",
      items: () => [piece({ type: "pictures", pair: "D" }), piece({ type: "full-task", task: "d", help: "easy", note: "1/3 tayyor" }, LESSON6_TASK_IDS.easy)],
    },
    {
      id: "p12-6-ortacha",
      card: "ortacha",
      skip: skipOnOneDay,
      button: () => "Davom etish",
      items: () => [piece({ type: "pictures", pair: "E" }), piece({ type: "full-task", task: "e", help: "normal", note: "2/3 tayyor" }, LESSON6_TASK_IDS.normal)],
    },
    {
      id: "p12-6-drill",
      title: "Tezkor savollar",
      skip: skipOnOneDay,
      button: () => "Davom etish",
      items: ({ answers }) => [
        ...msgs("Yakuniy sinovdan oldin qo’shimcha savollarni tez mashq qilamiz: 6 ta savol, har biriga 5 soniya tayyorlanish va 30 soniya gapirish."),
        piece({ type: "drill", questions: [...DRILL_QUESTIONS] }, DRILL_ID),
        ...(answers[DRILL_ID] ? [{ kind: "msg" as const, tone: "good" as const, text: "✓ Zo’r! Endi yakuniy sinovga o’tamiz." }] : []),
      ],
    },
    {
      id: "p12-6-yakuniy",
      card: "yakuniy",
      button: () => "Davom etish",
      items: () => [
        ...msgs("Endi yakuniy sinov. Yordam deyarli yo’q: so’zlar ham, savol turi ham ko’rsatilmaydi. Skeletga qarash mumkin, lekin imtihonda bunday tugma bo’lmaydi, shuning uchun qaramaslikka harakat qiling."),
        piece({ type: "pictures", pair: "G" }),
        piece({ type: "full-task", task: "g", help: "final" }, LESSON6_TASK_IDS.final),
      ],
    },
    {
      id: "p12-6-done",
      part12Map: DONE,
      finish: true,
      button: () => "Bosh sahifaga",
      retry: { label: "Yana urinish", screenId: "p12-6-yakuniy", when: (ctx) => !lesson6Passed(ctx) },
      // The first message depends on the final test (no claim the student hasn't just shown).
      items: (ctx: LessonContext) => [
        lesson6Passed(ctx)
          ? lesson4Result(ctx)
            ? { kind: "msg", tone: "good", text: "✓ Tabriklayman! Part 1.2 darslari tugadi va natijangiz 4-darsdagidan yaxshiroq." }
            : // No lesson 4 to compare with (1-day plan): only what the final test showed.
              { kind: "msg", tone: "good", text: "✓ Tabriklayman! Part 1.2 darslari tugadi." }
          : { kind: "msg", text: "Part 1.2 darslari tugadi. Ammo ba’zi joylar sizga hali qiyinlik qiladi: “!” belgili joylarni yana bir marta mashq qilib ko’ring." },
        ...msgs("Endi sizda rasm skeleti, uchta javob qolipi va imtihon kuni qoidalari bor."),
      ],
    },
  ],
};
