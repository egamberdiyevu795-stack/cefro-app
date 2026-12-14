import { LESSON7_UNAVAILABLE_TEXT, LESSON7_UNAVAILABLE_TITLE, lesson7StateOf } from "./part1-2-lesson-7";
import type { Item, LessonContext } from "./types";

/**
 * Part 2 (9-dars) and Part 3 (6-dars) last screen (owner, 14 Dec: every part's last lesson gives one free scored test):
 * why there is no scored test this time. Only lines Umid already approved for Part 1.1 / 1.2 lesson 7.
 * "ai" adds no line here: those lessons' approved "ai" lines promise a comparison the Part 2 / 3 result page does not show.
 * TODO(owner): a short Kapi line for "ai" ("the next test is scored by the AI, once, free").
 */
export function lesson7Items(ctx: Pick<LessonContext, "lesson7Ai" | "lesson7State">): Item[] {
  switch (lesson7StateOf(ctx)) {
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
