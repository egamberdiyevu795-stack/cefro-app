import { TRACK } from "./answer";
import { msgs } from "./shared";
import type { LessonFlow } from "./types";

/**
 * Part 2, lesson 8 text (Uzbek): retest (approved 29 Nov). One screen. “Testni boshlash” opens the existing Part 2
 * practice page with a card the student has not practised (the page sets the link: see app/learn/[step]/page.tsx).
 */
export const PART2_LESSON_8: LessonFlow = {
  step: "part-2-lesson-8",
  title: "Part 2 · 8-dars",
  number: 8,
  tracker: TRACK.q3Done,
  next: { href: "/practice/speaking/b2-part2-goal-you-set", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l8-1",
      button: () => "Testni boshlash",
      items: () =>
        msgs(
          "Oxirgi qadam: haqiqiy test. Yangi savol, xuddi imtihondagidek: 1 daqiqa tayyorlanish, 2 daqiqa gapirish.",
          "Bu safar yordam yo’q va javobingiz to’liq baholanadi — birinchi testingiz kabi. Keyin natijalarni yonma-yon ko’rasiz.",
        ),
    },
  ],
};
