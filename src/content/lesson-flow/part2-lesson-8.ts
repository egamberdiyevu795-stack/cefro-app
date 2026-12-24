import { ladderCard } from "@/domain/part2/ladder";
import { lesson7Items } from "./lesson7-items";
import { lesson7StateOf } from "./part1-2-lesson-7";
import { msgs } from "./shared";
import type { LessonContext, LessonFlow, Screen } from "./types";

const T = { boshi: "done", ortasi: "done", oxiri: "done", savol3: "done", timer: 120 } as const satisfies Partial<Screen>;

/** The final test's card: the first of these the student did not practise in lesson 6 (Goal or Decision first). */
export const FINAL_ORDER = ["goal", "decision", "failing", "tradition", "team", "advice", "happy"] as const;

/**
 * The card of the final test: one the student has not practised in lesson 6 (the 1-day plan leaves four). After the
 * longer plan every card was practised: then Goal, the first in the order.
 */
export function finalCard(ctx: LessonContext): string {
  const practised = new Set(ctx.lesson6?.practised ?? []);
  // Nothing practised yet (the usual way since 23 Dec): the topic the story was built on, so no word has to change.
  if (practised.size === 0) return "happy";
  return FINAL_ORDER.find((key) => !practised.has(key)) ?? FINAL_ORDER[0];
}

/** The free scored test's link: the final card, AI-scored (`?lesson=7`, server/access/lesson7.ts). */
export const PART2_LESSON7_START = (ctx: LessonContext) => `/practice/speaking/${ladderCard(finalCard(ctx)).taskId}?lesson=7`;

/** The free AI score is open: straight to it (the student recorded the same 2-minute answer twice before 23 Dec). */
const scored = (ctx: LessonContext) => lesson7StateOf(ctx) === "ai";

const pinFinal = (ctx: LessonContext) => ({ taskId: ladderCard(finalCard(ctx)).taskId });

/**
 * Part 2, lesson 8 text (Uzbek): “Yakuniy sinov”, the free final test (decided 1 Dec). One exam-style answer on a card the
 * student has not practised: 1 minute of preparation that starts only on the tap, then up to 2 minutes of speaking.
 * Checked by the free checks only (the time, the question-3 formula words, the student's self-check for questions 1
 * and 2), shown next to the first whole answer of lesson 6. Nothing calls the AI.
 */
export const PART2_LESSON_8: LessonFlow = {
  step: "part-2-lesson-8",
  title: "Part 2 · 6-dars",
  number: 6,
  next: { href: "/learn/part-2-lesson-bridge", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  // The free scored test (owner, 14 Dec): the same card, now scored by the AI once per account.
  finishHref: (ctx) => (lesson7StateOf(ctx) === "ai" ? PART2_LESSON7_START(ctx) : undefined),
  screens: [
    {
      id: "l8-1",
      // Fresh state (P2-B1): the test starts with an empty answer map; the finished one is earned on the result screen.
      timer: 0,
      button: () => "Testni boshlash",
      items: () => msgs("Endi haqiqiy test, xuddi imtihondagidek: 1 daqiqa tayyorlanish, 2 daqiqa gapirish."),
    },
    {
      id: "l8-prep",
      skip: scored,
      timer: 0,
      pinnedFor: pinFinal,
      button: () => "Gapirishni boshlash",
      items: (ctx) => [
        { kind: "msg", text: "Tayyorlanish: 1 daqiqa. O’ylab oling: qaysi so’z almashadi, va 3-savolga fikringiz qanday?" },
        { kind: "prep", id: "l8-prep", card: finalCard(ctx), exam: true },
      ],
    },
    {
      id: "l8-speak",
      skip: scored,
      // The recorder's own map is the only one while speaking (P2-B2).
      pinnedFor: pinFinal,
      button: () => "Davom etish",
      items: (ctx) => [
        { kind: "msg", text: "Endi to’liq javobingizni ayting: 2 daqiqagacha." },
        { kind: "practice", id: "l8-speak", card: finalCard(ctx), exam: true },
      ],
    },
    {
      id: "l8-result",
      ...T,
      finish: true,
      button: (ctx) => (lesson7StateOf(ctx) === "ai" ? "Sinovni boshlash" : "7-darsga o’tish"),
      items: (ctx) => [
        ...(scored(ctx)
          ? []
          : [
              { kind: "final-compare", card: finalCard(ctx) } as const,
              { kind: "msg", text: "Bu tekshiruv javobingiz strukturasini ko’radi. Grammatika va lug’atingizni baholamaydi." } as const,
            ]),
        ...lesson7Items(ctx, "2"),
      ],
    },
  ],
};
