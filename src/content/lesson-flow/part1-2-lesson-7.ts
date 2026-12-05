import { piece, LESSON7_SELF_ID } from "./part1-2-pieces";
import { msgs } from "./shared";
import type { LessonFlow } from "./types";

/**
 * Part 1.2, lesson 7 · Yakuniy sinov. Same two ways as Part 1.1 lesson 7 (part1-1-lesson-7.ts); the text is CEFRO's own
 * minimal wording (listed in the pull request), the spec has only a “later” note.
 *  - off (the default): the lesson 6 final task again as a free self-check (pair G), no AI;
 *  - on: one real Part 1.2 task, scored by the existing evaluator, compared with the earliest scored Part 1.2 attempt.
 * TODO(pair F): the spec keeps pair F (car vs public transport) for this test, but the app has no such task (it was left out of
 * the bank on purpose, see part1-2-tasks.ts). The owner's bus and car photos (2026-12-05) are in the project files, not yet here. Until it exists the test uses the real task below
 * ("board games or TV"), which no lesson practises.
 */
export const PART12_LESSON7_TASK = "b1-part1-2-board-games-or-tv";
export const PART12_LESSON7_START = `/practice/speaking/${PART12_LESSON7_TASK}?lesson=7`;

export const PART12_LESSON_7: LessonFlow = {
  step: "part-1-2-lesson-7",
  title: "Part 1.2 · 7-dars",
  number: 7,
  next: { href: "/dashboard", small: { label: "To’liq baho olish: Part 1 mock", href: "/practice/mock" } },
  screens: [
    {
      id: "p12-7-1",
      button: () => "Davom etish",
      items: () => [
        ...msgs("7-dars: yakuniy sinov. Bitta mavzu, imtihondagidek 3 ta savol, ketma-ket."),
        ...msgs("Yordam deyarli yo’q. Skeletni va qoliplarni eslang."),
      ],
    },
    {
      id: "p12-7-self",
      skip: (ctx) => !!ctx.lesson7Ai,
      button: () => "Davom etish",
      items: () => [piece({ type: "pictures", pair: "G" }), piece({ type: "full-task", task: "g", help: "final" }, LESSON7_SELF_ID)],
    },
    {
      id: "p12-7-done",
      finish: true,
      button: (ctx) => (ctx.lesson7Ai ? "Sinovni boshlash" : "Bosh sahifaga"),
      items: (ctx) =>
        ctx.lesson7Ai
          ? msgs("Endi sinovning o’zi: javobingizni AI baholaydi. Natijani birinchi baholangan javobingiz bilan solishtiramiz.")
          : msgs("Bu safar sinovni o’zingiz tekshirdingiz. AI bilan baholash hozircha ochiq emas."),
    },
  ],
};
