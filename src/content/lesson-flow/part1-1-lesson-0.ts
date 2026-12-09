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
        ...msgs("Part 1.1 jami 5 ball beradi. Bu imtihonning eng oson qismi: sizdan o’zingiz haqingizda 3 ta oddiy savol so’raladi."),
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
        ...msgs(
          "Yuqori ball uchun murakkab ingliz tili kerak emas. Hozirgi bilimingizni to’g’ri ishlatsangiz yetadi.",
          "Maqsadimiz: iloji boricha kamroq dars qilib, ko’proq natija olish. Shuning uchun men sizga faqat ballni eng tez oshiradigan narsalarni o’rgataman.",
        ),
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
          "2-dars (10 daqiqa) — **Javob formulasi**. Javob → Sabab → Misol: nima deyishni bilmay qolmaysiz.",
          "3-dars (10 daqiqa) — **3 ta kuchli tuzilma**. Javobingizni A2 dan yuqori qiladi.",
          "4-dars (18 daqiqa, 2 qism) — **Mening javoblarim**. Eng ko’p so’raladigan 10 ta savolga o’z javoblaringizni tayyorlaysiz.",
          "5-dars (2 daqiqa) — **Imtihon kuni qoidalari**. Kutilmagan holatda nima qilishni bilasiz.",
          "6-dars (8 daqiqa) — **Mashq**. Imtihondagidek savollar, yordam kamayib boradi.",
          "7-dars (3 daqiqa) — **Yakuniy sinov**. Natijangizni birinchi mock’ingiz bilan solishtiramiz.",
          "Hammasi ~54 daqiqa. Bir kunda yoki bir necha kunga bo’lib qilsangiz ham bo’ladi.",
        ),
    },
  ],
};
