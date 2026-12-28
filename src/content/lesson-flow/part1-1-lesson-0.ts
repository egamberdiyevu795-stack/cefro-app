import { msgs } from "./shared";
import { newLine, PART11_V2_NEW } from "./part1-1-v2-copy";
import type { LessonFlow } from "./types";

/**
 * Part 1.1, lesson 0 (~1 min): what Part 1.1 is. Shown once; no answer map yet. v2 (28 Dec): the roadmap screen is cut (the
 * course page lists the lessons, and its "~43 daqiqa" was wrong).
 */
export const PART11_LESSON_0: LessonFlow = {
  step: "part-1-1-lesson-0",
  title: "Part 1.1 · 0-dars",
  number: 0,
  next: { href: "/learn/part-1-1-lesson-1" },
  screens: [
    {
      id: "p11-0-1",
      button: () => "Usul qanday?",
      items: () => [
        ...msgs("Part 1.1 — imtihonning eng oson qismi: sizga o’zingiz haqingizda 3 ta oddiy savol beriladi."),
        {
          kind: "card",
          title: "MISOL",
          lines: [
            { text: "1-savol — “Do you live in a house or a flat?”" },
            { text: "2-savol — “What do you do in your free time?”" },
            { text: "3-savol — “Tell me about your first teacher.”" },
            { text: "Har biriga 5 soniya tayyorlanish, 30 soniya gapirish." },
          ],
        },
        ...msgs("Bu qismda 5 ball olish uchun murakkab ingliz tili shart emas. To’g’ri usul yetarli."),
        ...newLine(PART11_V2_NEW.lesson0Promise),
      ],
    },
  ],
};
