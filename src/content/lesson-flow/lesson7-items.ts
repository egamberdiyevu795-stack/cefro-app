import { LESSON7_UNAVAILABLE_TEXT, LESSON7_UNAVAILABLE_TITLE, lesson7StateOf, paidNext } from "./part1-2-lesson-7";
import type { Item, LessonContext } from "./types";

/**
 * Part 2 (9-dars) and Part 3 (6-dars) last screen (owner, 14 Dec: every part's last lesson gives one free scored test):
 * why there is no scored test this time. Only lines Umid already approved for Part 1.1 / 1.2 lesson 7.
 * "ai": its own line (written by Claude at the owner's request, 14 Dec): the Part 1 lines promise a comparison the Part 2 / 3
 * result page does not show. Part 2 scores the same card again; Part 3 a new topic.
 */
export const LESSON7_AI_LINE = {
  "2": "Tayyormisiz? Javobingizni AI baholaydi. Bu sinov faqat bir marta bepul.",
  "3": "Endi yangi mavzu: javobingizni AI baholaydi. Bu sinov bir marta bepul.",
} as const;

export function lesson7Items(ctx: Pick<LessonContext, "lesson7Ai" | "lesson7State" | "lesson7PaidNext">, part: "2" | "3"): Item[] {
  switch (lesson7StateOf(ctx)) {
    case "ai":
      return [{ kind: "msg", text: LESSON7_AI_LINE[part] }, ...paidNext(ctx)];
    case "used":
      return [{ kind: "msg", text: "Bepul AI baholash allaqachon ishlatilgan. Bu safar sinovni o’zingiz tekshirdingiz." }];
    case "limit":
      return [{ kind: "msg", text: "Bugun AI baholash limiti tugadi. Ertaga qayta urinib ko’ring yoki hozir o’zingiz tekshiring." }];
    case "unavailable":
      return [{ kind: "card", title: LESSON7_UNAVAILABLE_TITLE, lines: [{ text: LESSON7_UNAVAILABLE_TEXT }] }];
    default:
      return [];
  }
}
