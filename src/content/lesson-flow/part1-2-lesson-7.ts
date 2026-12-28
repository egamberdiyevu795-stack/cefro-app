import { piece, LESSON7_SELF_ID } from "./part1-2-pieces";
import { msgs } from "./shared";
import type { Item, LessonContext, LessonFlow } from "./types";

/**
 * Part 1.2, lesson 7 · Yakuniy sinov (9 Dec rework). Both ways use pair F (car vs public transport, task
 * `b1-part1-2-car-or-public-transport`), never the 6.4 pair G task again:
 *  - the free scored test (`ctx.lesson7State === "ai"`): every student gets ONE free AI-scored attempt, unlocked when Part 1.2
 *    lessons 0–6 are finished (decided on the server, learn/[step]/page.tsx); the last button opens the real scored practice;
 *  - otherwise the free self-check (pair F, no AI), then a line that says why there is no scored test this time.
 * The scored test is compared with the student's earliest scored Part 1.2 attempt (the result page).
 */
export const PART12_LESSON7_TASK = "b1-part1-2-car-or-public-transport";
export const PART12_LESSON7_START = `/practice/speaking/${PART12_LESSON7_TASK}?lesson=7`;

/** What lesson 7 can do for this student: the free scored test, or why it cannot. */
export type Lesson7State = "ai" | "used" | "limit" | "unavailable";

/** Approved by Umid 11 Dec: AI scoring is paused by the admin or the whole app's daily budget is reached (spec 11 Dec). */
export const LESSON7_UNAVAILABLE_TITLE = "Bepul baholash hozircha mavjud emas";
// Approved by Umid 11 Dec
export const LESSON7_UNAVAILABLE_TEXT =
  "Ko‘p o‘quvchi bir vaqtda baholash so‘ragani uchun AI baholash vaqtincha to‘xtadi. Bepul urinishingiz saqlanib qoladi: keyinroq qaytib keling. Hozircha darsning qolgan qismini davom ettirishingiz mumkin.";

/** The state this student is in (a Part 1.1 student, or where nothing was decided, has the plain on/off switch). */
/** Said before the free scored test when trying again costs money (owner, 27 Dec). DRAFT wording. */
export const LESSON7_PAID_NEXT = "Keyingi AI tekshiruvlar pullik.";
export const paidNext = (ctx: Pick<LessonContext, "lesson7PaidNext">): Item[] => (ctx.lesson7PaidNext ? [{ kind: "msg", text: LESSON7_PAID_NEXT }] : []);

export const lesson7StateOf = (ctx: Pick<LessonContext, "lesson7Ai" | "lesson7State">): Lesson7State | "off" => ctx.lesson7State ?? (ctx.lesson7Ai ? "ai" : "off");

export const PART12_LESSON_7: LessonFlow = {
  step: "part-1-2-lesson-7",
  title: "Part 1.2 · 5-dars",
  number: 7,
  // v2 (Umid, 28 Dec): the free AI test right after the full answer (4-dars); exam-day rules and practice come after.
  next: { href: "/learn/part-1-2-lesson-5", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p12-7-1",
      button: () => "Davom etish",
      items: () => msgs("Imtihondagidek 3 ta savol, ketma-ket. Skelet va qoliplarni eslang."),
    },
    {
      id: "p12-7-self",
      skip: (ctx) => lesson7StateOf(ctx) === "ai",
      button: () => "Davom etish",
      items: () => [piece({ type: "pictures", pair: "F" }), piece({ type: "full-task", task: "f", help: "final" }, LESSON7_SELF_ID)],
    },
    {
      id: "p12-7-done",
      finish: true,
      button: (ctx) => (lesson7StateOf(ctx) === "ai" ? "Sinovni boshlash" : "6-darsga o’tish"),
      items: (ctx) => {
        switch (lesson7StateOf(ctx)) {
          case "ai":
            return [...msgs("Tayyormisiz? Javobingizni AI baholaydi. Bu sinov bir marta bepul."), ...paidNext(ctx)];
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
