import { LESSON4_TASK_ID, piece, type Part12MapState } from "./part1-2-pieces";
import { msgs } from "./shared";
import type { LessonFlow } from "./types";

/**
 * Part 1.2, lesson 4 · To’liq 1.2 (~5 min): one whole task, as in the exam, on pair C (supermarket vs open-air market).
 * No AI scoring: the free check reads the answer's structure. The first question starts only on the “Boshlash” tap,
 * then the three questions follow by themselves (read aloud → preparation → recording), and the result (4.3) shows on
 * the same screen. The answer map inside the task fills 4-SAVOL → 5-SAVOL → 6-SAVOL.
 */

const DONE: Part12MapState = ["done", "done", "done"];

export const PART12_LESSON_4: LessonFlow = {
  step: "part-1-2-lesson-4",
  title: "Part 1.2 · 4-dars",
  number: 4,
  next: { href: "/learn/part-1-2-lesson-5", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p12-4-1",
      button: () => "Davom etish",
      items: () => [
        ...msgs("Endi hammasini birlashtiramiz: imtihondagidek 3 ta savol ketma-ket."),
        {
          kind: "card",
          lines: [{ text: "rasm savoli (4-savol) — 10 soniya tayyorlanish, 45 soniya gapirish" }, { text: "qo’shimcha savollar (5, 6) — 5 + 30 soniya" }],
        },
        ...msgs("Har bir savol ovoz bilan o’qiladi. Tayyorlanish vaqtida savol turini taniysiz va qolipni tanlaysiz."),
        piece({ type: "pictures", pair: "C" }),
        piece({ type: "full-task", task: "c", help: "lesson4" }, LESSON4_TASK_ID),
      ],
    },
    {
      id: "p12-4-done",
      part12Map: DONE,
      finish: true,
      button: () => "5-darsga o’tish",
      // The task is done (the button waited for it): the first whole answer exists, so this claim is true.
      items: () => [
        { kind: "msg", tone: "good", text: "✓ Tabriklayman! Birinchi to’liq Part 1.2 javobingiz tayyor." },
        ...msgs("Keyingi darsda imtihon kuni qoidalari, undan keyin esa har xil rasmlarda mashq. Ozgina tanaffus qilib, miyangizga dam bering: keyin davom etish osonroq bo’ladi."),
      ],
    },
  ],
};
