import { PART11_BANK_ENTRY_ID } from "@/content/speaking/part1/part1-1-sets";
import { piece } from "./part1-1-pieces";
import { msgs } from "./shared";
import type { LessonFlow } from "./types";

/**
 * Part 1.1, lesson 7 · Yakuniy sinov. The spec only has a “later” note for it (no screens), so the text below is CEFRO's own
 * minimal wording (listed in the pull request). Two ways, chosen by the owner's per-student switch ("AI baholi 7-dars", /admin):
 *  - off (the default): the same free self-check as lessons 4–6 (one set of 3 questions, ticks where the browser cannot listen), no AI;
 *  - on: the last screen opens one real Part 1.1 practice set (`?lesson=7`), scored by the existing evaluator; its result page
 *    compares with the student's earliest scored Part 1.1 attempt.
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
      button: () => "Davom etish",
      items: () => [
        ...msgs("7-dars: yakuniy sinov. Bitta to’plam, imtihondagidek 3 ta savol, ketma-ket."),
        ...msgs("Yordam deyarli yo’q. Formulani eslang: javob → tafsilot → sabab yoki fikr."),
      ],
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
      button: (ctx) => (ctx.lesson7Ai ? "Sinovni boshlash" : "Bosh sahifaga"),
      items: (ctx) =>
        ctx.lesson7Ai
          ? msgs("Endi sinovning o’zi: javobingizni AI baholaydi. Natijani birinchi baholangan javobingiz bilan solishtiramiz.")
          : msgs("Bu safar sinovni o’zingiz tekshirdingiz. AI bilan baholash hozircha ochiq emas."),
    },
  ],
};
