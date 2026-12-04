import { msgs } from "./shared";
import type { LessonFlow } from "./types";

/** Part 1.1, lesson 0 (~1 min): what Part 1.1 is and the roadmap. Shown once; no answer map yet. */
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
      ],
    },
    {
      id: "p11-0-2",
      button: () => "Ketdik!",
      // One message per lesson, arriving one by one; the title in bold.
      items: () =>
        msgs(
          "Oldinda nima bor? Darslar shunday:",
          "1-dars (3 daqiqa) — **Ikki sir**. 4 ball bilan 5 ball orasidagi farqni ko’rasiz.",
          "2-dars (6 daqiqa) — **Javob formulasi**. Har qanday savolga 3 ta gapda javob berasiz.",
          "3-dars (8 daqiqa) — **5 ta kuchli tuzilma**. Javobingizni A2 dan yuqori qiladi.",
          "4-dars (18 daqiqa, 2 qism) — **Mening javoblarim**. Eng ko’p so’raladigan 10 ta savolga o’zingizning javoblaringizni tayyorlaysiz.",
          "5-dars (2 daqiqa) — **Imtihon kuni qoidalari**. Nima bo’lsa ham, nima qilishni bilasiz.",
          "6-dars (8 daqiqa, 3 to’plam) — **Mashq va yakuniy sinov**. Oxirgisi xuddi imtihondagidek.",
          "Hammasi ~46 daqiqa. Bir kunda yoki bir necha kunga bo’lib qilsangiz ham bo’ladi.",
        ),
    },
  ],
};
