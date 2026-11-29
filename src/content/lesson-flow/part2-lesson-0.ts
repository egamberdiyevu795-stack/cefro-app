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
          text: "Oldinda nima bor? Javobingiz 3 qismdan iborat. Sizga oson bo’lishi uchun qismlarga bo’lib o’rganamiz va yodlaymiz.",
        },
        { kind: "msg", text: "1 · 3 ta savol (3 daq): Ko’pchilik aynan shu yerda ball yo’qotadi." },
        { kind: "msg", text: "2 · Javob boshi (5 daq): Har qanday mavzuning birinchi 15 soniyasida nimani gapirishni o’rganasiz." },
        { kind: "msg", text: "3 · Javob o’rtasi, 2 qism (10 daq): Ballni aynan shu ko’taradi." },
        { kind: "msg", text: "4 · Javob oxiri (5 daq): Bitta javobni har xil savolga moslashtirasiz." },
        { kind: "msg", text: "5 · 3-savol formulasi (4 daq): Fikringizni 3 qadamda aytasiz." },
        { kind: "msg", text: "6 · Mashq: osondan qiyinga." },
        { kind: "msg", text: "7 · Imtihon kuni qoidalari (3 daq): Nima bo’lsa ham, nima qilishni bilasiz." },
        { kind: "msg", text: "8 · Qayta test: oldingi va yangi natijangizni yonma-yon ko’rasiz." },
        { kind: "msg", text: "Hammasi ~35 daqiqa. Bir kunda yoki bir necha kunga bo’lib qilsangiz ham bo’ladi." },
      ],
    },
  ],
};
