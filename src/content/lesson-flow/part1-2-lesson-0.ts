import { piece } from "./part1-2-pieces";
import { msgs } from "./shared";
import type { LessonFlow } from "./types";

/**
 * Part 1.2, lesson 0 (~1 min): what Part 1.2 is and the method. No answer map yet. v2 (28 Dec): the roadmap screen is cut
 * (the course page lists the lessons; its order and "50 daqiqa" were out of date).
 */
export const PART12_LESSON_0: LessonFlow = {
  step: "part-1-2-lesson-0",
  title: "Part 1.2 · 0-dars",
  number: 0,
  next: { href: "/learn/part-1-2-lesson-1" },
  screens: [
    {
      id: "p12-0-1",
      button: () => "Usul qanday?",
      items: () => [
        ...msgs(
          "Part 1.2 nisbatan oson qism, ayniqsa darajangiz B1 bo’lsa bu yaxshi imkoniyat. Bu partda ham 1.1 kabi jami 5 ballni qo’lga kiritishingiz mumkin. Lekin ko’pchilik shu partda ball yo’qotadi. Men sizga (har doimgidek) faqat ballingizni ko’tarish uchun kerakli narsalarni o’rgataman. Shunda o’ylagan ballingizni ortiqcha vaqt sarflashlarsiz, faqat kerakli narsalarni amalga oshirib olishingiz mumkin.",
          "Xabaringiz bordir, bu partda ekranda ikkita rasm chiqadi va sizga 3 ta savol beriladi. Har bir savoldan oldin bir necha soniya tayyorlanasiz.",
        ),
        piece({ type: "misol" }),
        ...msgs("Bundan keyin ikki nomni ishlatamiz: RASM SAVOLI (4-savol) va QO’SHIMCHA SAVOLLAR, ya’ni rasmga bog’liq bo’lgan savollar (5 va 6-savollar)."),
      ],
    },
    {
      id: "p12-0-2",
      button: () => "Davom etish",
      items: () =>
        msgs(
          "Part 1.2 da aytib o’tganimdek ikkita rasm beriladi, ularni har safar deyarli bir xil usul bilan tasvirlaganimiz uchun, yodlab olish bizga ustunlik beradi. Masalan, bu partda vaqt juda qisqa bo’lgani uchun, hozir sizga 2 ta tayyor narsa beraman.",
          "1 · Rasm skeleti — rasm savoli (4-savol) uchun. Har qanday ikki rasmni 45 soniyada tasvirlab berishingizga yordam beradigan struktura.",
          "2 · Uchta javob qolipi — qo’shimcha savollar (5 va 6) uchun. Savol turiga qarab, unga mos qolipni ishlatasiz.",
        ),
    },
  ],
};
