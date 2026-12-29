import { PART11_BANK_ENTRY_ID } from "@/content/speaking/part1/part1-1-sets";
import { piece } from "./part1-1-pieces";
import { msgs } from "./shared";
import { newLine, PART11_V2_NEW } from "./part1-1-v2-copy";
import type { LessonFlow } from "./types";
import { LESSON7_UNAVAILABLE_TEXT, LESSON7_UNAVAILABLE_TITLE, lesson7StateOf, paidNext } from "./part1-2-lesson-7";

/**
 * Part 1.1, lesson 7 · Yakuniy sinov. The spec only has a “later” note for it (no screens), so the text below is CEFRO's own
 * minimal wording (listed in the pull request). Since 11 Dec (owner) every student gets one free scored test, like Part 1.2
 * (server/access/lesson7.ts); the owner's per-student switch ("AI baholi 7-dars", /admin) still opens it as well.
 *  - "ai": the last screen opens one real Part 1.1 practice set (`?lesson=7`), scored by the existing evaluator; its result page
 *    compares with the student's earliest scored Part 1.1 attempt;
 *  - otherwise: the same free self-check as lessons 4–6 (one set of 3 questions, ticks where the browser cannot listen), no AI,
 *    and the last screen says why.
 */
export const PART11_LESSON7_START = `/practice/speaking/${PART11_BANK_ENTRY_ID}?lesson=7`;
export const LESSON7_SELF_ID = "p11-7-final";

export const PART11_LESSON_7: LessonFlow = {
  step: "part-1-1-lesson-7",
  title: "Part 1.1 · 3-dars",
  number: 7,
  next: { href: "/learn/part-1-1-lesson-3", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p11-7-1",
      button: () => "Davom etish",
      items: () => [
        ...newLine(PART11_V2_NEW.testOpening),
        ...msgs("Bitta to’plam, imtihondagidek 3 ta savol, ketma-ket."),
        ...msgs("Formulani eslang: javob → sabab → misol."),
      ],
    },
    {
      id: "p11-7-self",
      skip: (ctx) => lesson7StateOf(ctx) === "ai",
      button: () => "Davom etish",
      items: () => [piece({ type: "set6", set: 3, simple: true }, LESSON7_SELF_ID)],
    },
    {
      id: "p11-7-done",
      finish: true,
      button: (ctx) => (lesson7StateOf(ctx) === "ai" ? "Sinovni boshlash" : "4-darsga o’tish"),
      items: (ctx) => {
        switch (lesson7StateOf(ctx)) {
          case "ai":
            return [...msgs("Endi sinovning o’zi: javobingizni AI baholaydi."), ...paidNext(ctx)];
          case "used":
            return msgs("Bepul AI baholash allaqachon ishlatilgan. Bu safar sinovni o’zingiz tekshirdingiz.");
          case "limit":
            return msgs("Bugun AI baholash limiti tugadi. Ertaga qayta urinib ko’ring yoki hozir o’zingiz tekshiring.");
          case "unavailable":
            return [{ kind: "card", title: LESSON7_UNAVAILABLE_TITLE, lines: [{ text: LESSON7_UNAVAILABLE_TEXT }] }];
          default:
            return msgs("Bu safar sinovni o’zingiz tekshirdingiz. AI bilan baholash hozircha ochiq emas.");
        }
      },
    },
  ],
};
