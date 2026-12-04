import type { LessonFlow } from "./types";
import { NEXT_SMALL, msg } from "./part3-shared";

/**
 * Part 3, lesson 5 (Uzbek, from docs/lessons/part3-screens.md, approved 1 Dec): Imtihon kuni qoidalari. Nine rule cards (the same
 * cards and sheet as Part 2 lesson 7, with Part 3's rules in part3-rules.ts) and a "Shpargalka" with the same rules.
 * 5.1 the cards; 5.2 one rule opens as a sheet on the same screen; then the last message and the way on.
 */
export const PART3_LESSON_5: LessonFlow = {
  step: "part-3-lesson-5",
  title: "Part 3 · 5-dars",
  number: 5,
  next: { href: "/learn/part-3-lesson-6", small: NEXT_SMALL },
  screens: [
    {
      id: "p3-5-1",
      cheatSheet: true,
      button: () => "Hammasini o’qib chiqdim",
      items: () => [
        msg("Imtihon kuni hamma narsa rejadagidek ketmasligi mumkin. Shuning uchun Part 3 da har bir holatda nima qilishni hozir o’rgatib o’taman:"),
        { kind: "rules", set: "part3" },
      ],
    },
    {
      id: "p3-5-done",
      finish: true,
      button: () => "6-darsga o’tish",
      items: () => [msg("✓ Endi har qanday holatda nima qilishni bilasiz. Oxirgi qadam: mashq va yakuniy sinov.", "good")],
    },
  ],
};
