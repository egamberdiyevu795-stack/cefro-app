import type { LessonFlow } from "./types";

/** Part 2, lesson 0 text (Uzbek): what Part 2 is and what is ahead. */
export const PART2_LESSON_0: LessonFlow = {
  step: "part-2-lesson-0",
  title: "Part 2 · 0-dars",
  number: 0,
  next: { href: "/learn/part-2-lesson-1" },
  screens: [
    {
      id: "l0-1",
      button: () => "Usul qanday?",
      items: () => [
        {
          kind: "msg",
          text: "Part 2 — eng ko’p ball yig’ish mumkin bo’lgan qism. Odatda Part 2 ko’pchilikka qiyin tuyuladi, ayniqsa 2 daqiqa to’xtamasdan gapirish.",
        },
        {
          kind: "msg",
          text: "Men o’rgatadigan usul bilan istalgan Part 2 mavzusida bemalol 2 daqiqa gapirib, yuqori ball olishingiz mumkin.",
        },
      ],
    },
    {
      id: "l0-2",
      button: () => "Davom etish",
      items: () => [
        { kind: "msg", text: "Part 2 ning deyarli barcha savollariga mos keladigan bitta kuchli idea tayyorlab olasiz." },
        { kind: "msg", text: "Lekin buni hamma savolga bir xil shablon deb o’ylamang." },
        { kind: "msg", text: "Bu usul ancha aqlli: ideangiz mavzuni ko’rishingizdan oldin tayyor bo’ladi." },
        { kind: "msg", text: "Bitta ideani chiroyli gapirishni o’rganib, uni deyarli hamma mavzuga moslashtiramiz." },
        { kind: "msg", text: "Ammo ba’zi savollarga osonlikcha mos kelmaydi. Ularni qanday hal qilishni ham ko’rsataman!" },
      ],
    },
    {
      id: "l0-3",
      button: () => "Ketdik!",
      items: () => [
        {
          kind: "msg",
          text: "Oldinda nima bor? Part 2 javobi 3 qismdan iborat: boshi, o’rtasi va oxiri. Sizga oson bo’lishi uchun qismlarga bo’lib o’rganamiz va yodlaymiz. Pastda esa darslar ro’yxatini ko’rishingiz mumkin.",
        },
        // One message per lesson: "N-dars (X daqiqa) — **Title**. Reason" (the title in bold, no bare numbering).
        { kind: "msg", text: "1-dars (3 daqiqa) — **Uchta savol**. Ko’pchilik aynan shu yerda ball yo’qotadi." },
        { kind: "msg", text: "2-dars (10–15 daqiqa) — **Javob boshi**. Har qanday mavzuning birinchi 15 soniyasida nimani gapirishni o’rganasiz." },
        { kind: "msg", text: "3-dars (20 daqiqa, 2 qism) — **Javob o’rtasi**. Ballni aynan shu ko’taradi." },
        { kind: "msg", text: "4-dars (10–15 daqiqa) — **Javob oxiri**. Bitta javobni har xil savolga moslashtirasiz." },
        { kind: "msg", text: "5-dars (4 daqiqa) — **3-savol formulasi**. Fikringizni 3 qadamda aytasiz." },
        { kind: "msg", text: "6-dars (10 daqiqa) — **Ko’prik topish**. Hikoyangizni qiyin mavzularga ham moslashtirasiz." },
        { kind: "msg", text: "7-dars — **Mashq**. Osondan qiyinga." },
        { kind: "msg", text: "8-dars (5 daqiqa) — **Imtihon kuni qoidalari**. Nima bo’lsa ham, nima qilishni bilasiz." },
        { kind: "msg", text: "9-dars (5 daqiqa) — **Yakuniy sinov**. Hammasini imtihondagidek bir marta sinab ko’rasiz." },
        { kind: "msg", text: "Hammasi ~1 soat. Bir kunda yoki bir necha kunga bo’lib qilsangiz ham bo’ladi." },
      ],
    },
  ],
};
