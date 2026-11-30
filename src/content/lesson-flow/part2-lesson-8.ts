import { msgs } from "./shared";
import type { LessonFlow, Screen } from "./types";

const T = { boshi: "done", ortasi: "done", oxiri: "done", savol3: "done", timer: 120 } as const satisfies Partial<Screen>;

/**
 * Part 2, lesson 8 text (Uzbek): retest (approved 29 Nov). One screen. “Testni boshlash” opens the existing Part 2
 * practice page with a card the student has not practised (app/learn/[step]/page.tsx sets the link).
 */
export const PART2_LESSON_8: LessonFlow = {
  step: "part-2-lesson-8",
  title: "Part 2 · 8-dars",
  number: 8,
  next: { href: "/practice/speaking/b2-part2-goal-you-set", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l8-1",
      ...T,
      button: () => "Testni boshlash",
      items: () =>
        msgs(
          "Oxirgi qadam: haqiqiy test. Yangi savol, xuddi imtihondagidek: 1 daqiqa tayyorlanish, 2 daqiqa gapirish.",
          "Bu safar yordam yo’q va javobingiz to’liq baholanadi — birinchi testingiz kabi. Keyin natijalarni yonma-yon ko’rasiz.",
        ),
    },
  ],
};
