import { piece } from "./part1-1-pieces";
import { msgs } from "./shared";
import type { LessonFlow } from "./types";

/**
 * Part 1.1, lesson 5 · Imtihon kuni qoidalari (~2 min), before the practice: the eight rule cards (5.1), each opening its
 * sheet on the same screen (5.2: the fix, the exact English words with a speaker button, the amber consequence line,
 * “Misolni tinglash” under its question, “Mashq: gapni ayting” with a free speech check, “Yopish”). Also on the cheat sheet.
 */
export const PART11_LESSON_5: LessonFlow = {
  step: "part-1-1-lesson-5",
  title: "Part 1.1 · 5-dars",
  number: 5,
  next: { href: "/learn/part-1-1-lesson-6", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p11-5-1",
      button: () => "Hammasini o’qib chiqdim",
      cheatSheet: true,
      items: () => [...msgs("Imtihon kuni hamma narsa rejadagidek ketmasligi mumkin. Part 1.1 da har bir holatda nima qilishni hozir o’rgatib o’taman:"), piece({ type: "rules11" })],
    },
    {
      id: "p11-5-done",
      finish: true,
      button: () => "6-darsga o’tish",
      items: () => [{ kind: "msg", tone: "good", text: "✓ Endi har qanday holatda nima qilishni bilasiz. Oxirgi qadam: mashq va yakuniy sinov." }],
    },
  ],
};
