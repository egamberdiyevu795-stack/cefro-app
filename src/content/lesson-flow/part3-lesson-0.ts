import type { LessonFlow } from "./types";
import { msg, msgs } from "./part3-shared";

/** Part 3, lesson 0 (Uzbek, from docs/lessons/part3-screens.md): what Part 3 is, the method and the roadmap. No answer map yet. */
export const PART3_LESSON_0: LessonFlow = {
  step: "part-3-lesson-0",
  title: "Part 3 · 0-dars",
  number: 0,
  next: { href: "/learn/part-3-lesson-1" },
  screens: [
    {
      id: "p3-0-1",
      button: () => "Usul qanday?",
      items: () => [
        ...msgs(
          "Part 3 — speakingning oxirgi va eng ko’p ball beradigan qismi: u 6 ballgacha baholanadi.",
          "Ekranda bitta fikr chiqadi. Uning ostida esa shu fikrning tarafdorlari (FOR) va qarshilari (AGAINST) aytadigan gaplar yozilgan bo’ladi. 1 daqiqa tayyorlanasiz, 2 daqiqa gapirasiz.",
        ),
        { kind: "p3-task", card: "p3-card-1", title: "MISOL", tapWords: true },
        msg("Yaxshi xabar: g’oya o’ylab topish shart emas, ular ekranda tayyor turadi. Sizning ishingiz — ularni o’z so’zlaringiz bilan tushuntirib berish va bir-biriga bog’lash."),
      ],
    },
    {
      id: "p3-0-2",
      button: () => "Davom etish",
      items: () => [
        ...msgs(
          "Men sizga bitta tayyor struktura beraman. Men uni “skelet” deb atayman: fikrlarni bir-biriga bog’laydigan tayyor gaplar.",
          "Skelet hech qachon o’zgarmaydi. Uning ichidagi fikrlarni esa mavzuga qarab almashtirasiz va har biriga bitta sabab qo’shasiz.",
        ),
        { kind: "p3-skeleton", parts: ["KIRISH", "TARAFDOR", "QARSHI", "XULOSA"], fill: "preview" },
        msg("Shunda javobingiz tartibli, bog’langan va o’z so’zlaringiz bilan bo’ladi. Part 3 da ballni aynan shu ko’taradi."),
      ],
    },
    {
      id: "p3-0-3",
      button: () => "Ketdik!",
      items: () => [
        msg("Oldinda nima bor? Javobingiz 4 qismdan iborat: kirish, tarafdor, qarshi va xulosa. Darslar shunday:"),
        msg("1-dars (3 daqiqa) — **Ikki sir**. Part 3 da ko’pchilik ballni aynan shu ikki joyda yo’qotadi."),
        msg("2-dars (20 daqiqa, 2 qism) — **Skelet**. Har qanday mavzuga mos tayyor strukturani yodlaysiz."),
        msg("3-dars (6 daqiqa) — **Fikrni kengaytirish**. Ekrandagi qisqa fikrni to’liq gapga aylantirasiz."),
        msg("4-dars (7 daqiqa) — **To’liq javob**. 2 daqiqani vaqtga qarab boshqarasiz."),
        msg("5-dars (2 daqiqa) — **Imtihon kuni qoidalari**. Nima bo’lsa ham, nima qilishni bilasiz."),
        msg("6-dars (15 daqiqa, 3 mavzu) — **Mashq va yakuniy sinov**. Osondan qiyinga, oxirgisi xuddi imtihondagidek."),
        msg("Hammasi ~55 daqiqa. Bir kunda yoki bir necha kunga bo’lib qilsangiz ham bo’ladi."),
      ],
    },
  ],
};
