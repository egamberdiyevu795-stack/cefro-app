import { TRACK } from "./answer";
import type { LessonFlow } from "./types";

/** Part 2, lesson 7 text (Uzbek): exam-day rules (approved 29 Nov). 7.1 the rule cards; 7.2 one rule opens as a sheet. */
export const PART2_LESSON_7: LessonFlow = {
  step: "part-2-lesson-7",
  title: "Part 2 · 7-dars",
  number: 7,
  tracker: TRACK.q3Done,
  next: { href: "/learn/part-2-lesson-8", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l7-1",
      button: () => "Hammasini o’qib chiqdim",
      cheatSheet: true,
      items: () => [
        { kind: "msg", text: "Imtihon kuni hamma narsa rejadagidek ketmaydi. Mana har bir holatda nima qilishingiz kerak:" },
        { kind: "rules" },
      ],
    },
  ],
};
