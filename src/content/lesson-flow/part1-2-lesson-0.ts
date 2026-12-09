import { piece } from "./part1-2-pieces";
import { msgs } from "./shared";
import type { LessonFlow } from "./types";

/** Part 1.2, lesson 0 (~1 min): what Part 1.2 is, the method, and the roadmap. No answer map yet. */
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
          "Part 1.2 nisbatan oson qism, ayniqsa darajangiz B1 bo’lsa bu yaxshi imkoniyat. Bu partda ham 1.1 kabi jami 5 ballni qo’lga kiritishingiz mumkin. Lekin ko’pchilik shu partda ball yo’qotadi. Men sizga (har doimgidek) faqat ballingizni ko’tarish uchun kerakli narsalarni o’rgataman. Shunda o'ylagan ballingizni ortiqcha vaqt sarflashlarsiz, faqat kerakli narsalarni amalga oshirib olishingiz mumkin.",
          "Xabaringiz bordir, bu partda ekranda ikkita rasm chiqadi va sizga 3 ta savol beriladi. Har bir savoldan oldin bir necha soniya tayyorlanasiz.",
        ),
        piece({ type: "misol" }),
        ...msgs("Bundan keyin ikki nomni ishlatamiz: RASM SAVOLI (4-savol) va QO’SHIMCHA SAVOLLAR, ya'ni rasmga bog’liq bo’lgan savollar (5 va 6-savollar)."),
      ],
    },
    {
      id: "p12-0-2",
      button: () => "Davom etish",
      items: () =>
        msgs(
          "Part 1.2 da aytib o’tganimdek ikkita rasm beriladi, ularni har safar deyarli bir xil usul bilan tasvirlaganimiz uchun, yodlab olish bizga ustunlik beradi. Masalan, bu partda vaqt juda qisqa bo'lgani uchun, hozir sizga 2 ta tayyor narsa beraman.",
          "1 · Rasm skeleti — rasm savoli (4-savol) uchun. Har qanday ikki rasmni 45 soniyada tasvirlab berishingizga yordam beradigan struktura.",
          "2 · Uchta javob qolipi — qo’shimcha savollar (5 va 6) uchun. Savol turiga qarab, unga mos qolipni ishlatasiz.",
        ),
    },
    {
      id: "p12-0-3",
      button: () => "Ketdik!",
      // One message per lesson, arriving one by one; the title in bold.
      items: () =>
        msgs(
          "Avval oldinda bizni nimalar kutayotganini ko'rib olaylik:",
          "1-dars (4 daqiqa) — **Ikki sir**. 4 ball bilan 5 ball orasidagi farqni shu yerda ko’rasiz.",
          "2-dars (20 daqiqa) — **Rasm skeleti**. Har qanday ikki rasmni 45 soniyada tasvirlashga ulgurasiz.",
          "3-dars (20 daqiqa) — **Uchta savol turi**. Qo’shimcha savollarga 30 soniyada qanday javob berishni o’rganasiz.",
          "4-dars (5 daqiqa) — **To’liq 1.2**. Imtihondagidek, vaqt bilan mashq qilasiz.",
          "5-dars (2 daqiqa) — **Imtihon kuni qoidalari**. Har xil vaziyatga tayyor bo’lasiz: nima bo’lsa, nima qilishni mana shu yerda o’rganasiz.",
          "6-dars (16 daqiqa, 3 mavzu) — **Mashq va yakuniy sinov**. Osondan qiyinga, oxirgisi xuddi imtihondagidek.",
          "7-dars (5 daqiqa) — **Yakuniy sinov**. Javobingizni AI baholaydi va oldingi natijangiz bilan solishtiradi.",
          "Hammasi taxminan 1 soat 10 daqiqa. Bir kunda yoki bir necha kunga bo’lib qilsangiz ham bo’ladi.",
        ),
    },
  ],
};
