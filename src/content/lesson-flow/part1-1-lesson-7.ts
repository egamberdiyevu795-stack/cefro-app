import { PART11_BANK_ENTRY_ID } from "@/content/speaking/part1/part1-1-sets";
import { piece } from "./part1-1-pieces";
import { msgs } from "./shared";
import type { LessonFlow } from "./types";

/**
 * Part 1.1, lesson 7 · Yakuniy sinov. Two ways, chosen by the owner's per-student switch ("AI baholi 7-dars", /admin):
 *  - on (the test group): 7.1's button opens one real Part 1.1 practice set (`?lesson=7`), scored by the existing evaluator (one
 *    AI attempt per student); the result page compares with the student's earliest scored Part 1.1 attempt (7.3);
 *  - off (the default): the same free self-check as lesson 6 (one set of 3 questions, ticks where the browser cannot listen), no AI.
 */
export const PART11_LESSON7_START = `/practice/speaking/${PART11_BANK_ENTRY_ID}?lesson=7`;
export const LESSON7_SELF_ID = "p11-7-final";

export const PART11_LESSON_7: LessonFlow = {
  step: "part-1-1-lesson-7",
  title: "Part 1.1 · 7-dars",
  number: 7,
  next: { href: "/dashboard", small: { label: "To’liq baho olish: Part 1 mock", href: "/practice/mock" } },
  screens: [
    {
      id: "p11-7-1",
      button: () => "Sinovni boshlash",
      items: () =>
        msgs(
          "7-dars: yakuniy sinov. Bitta to’plam, imtihondagidek 3 ta savol, ketma-ket. Javoblaringizni AI baholaydi.",
          "Yordam yo’q. Formulani eslang: Javob → Sabab → Misol.",
          "Natijani birinchi mock’ingizdagi Part 1.1 balli bilan solishtiramiz.",
        ),
    },
    {
      id: "p11-7-self",
      skip: (ctx) => !!ctx.lesson7Ai,
      button: () => "Davom etish",
      items: () => [piece({ type: "set6", set: 3 }, LESSON7_SELF_ID)],
    },
    {
      id: "p11-7-done",
      finish: true,
      skip: (ctx) => !!ctx.lesson7Ai,
      button: () => "Bosh sahifaga",
      items: () => msgs("Bu safar sinovni o’zingiz tekshirdingiz. AI bilan baholash hozircha ochiq emas."),
    },
  ],
};
