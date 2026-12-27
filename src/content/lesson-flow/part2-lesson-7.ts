import type { LessonFlow, Screen } from "./types";

const T = { boshi: "done", ortasi: "done", oxiri: "done", savol3: "done", timer: 120 } as const satisfies Partial<Screen>;

/** Part 2, lesson 7 text (Uzbek): exam-day rules (approved 29 Nov). 7.1 the rule cards; 7.2 one rule opens as a sheet on the same screen. */
export const PART2_LESSON_7: LessonFlow = {
  step: "part-2-lesson-7",
  title: "Part 2 · 9-dars",
  number: 9,
  next: { href: "/dashboard", small: { label: "To’liq baho olish: Part 2 mock", href: "/practice/mock" } },
  screens: [
    {
      id: "l7-1",
      ...T,
      cheatSheet: true,
      button: () => "Hammasini o’qib chiqdim",
      items: () => [
        { kind: "msg", text: "Imtihon kuni hamma narsa rejadagidek ketmaydi. Mana har bir holatda nima qilishingiz kerak:" },
        { kind: "rules" },
      ],
    },
  ],
};
