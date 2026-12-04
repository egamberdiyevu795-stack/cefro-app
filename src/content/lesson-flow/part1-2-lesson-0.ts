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
          "Part 1.2 nisbatan oson qism, ayniqsa darajangiz B1 bo’lsa. Lekin aynan shuning uchun ko’pchilik unga tayyorlanmaydi va ball yo’qotadi. Men sizga (har doimgidek) faqat ballingizni ko’tarish uchun kerakli narsalarni o’rgataman.",
          "Ekranda ikkita rasm chiqadi va sizga 3 ta savol beriladi. Har bir savoldan oldin bir necha soniya tayyorlanasiz.",
        ),
        piece({ type: "misol" }),
        ...msgs("Bundan keyin ikki nomni ishlatamiz: rasm savoli (4-savol) va qo’shimcha savollar (5 va 6-savollar)."),
      ],
    },
    {
      id: "p12-0-2",
      button: () => "Davom etish",
      items: () =>
        msgs(
          "Bu yerda vaqt juda qisqa, shuning uchun hozir sizga 2 ta tayyor narsa beraman.",
          "1 · Rasm skeleti — rasm savoli (4-savol) uchun. Har qanday ikki rasmni 45 soniyada tasvirlab berishingizga yordam beradigan tayyor gaplar.",
          "2 · Uchta javob qolipi — qo’shimcha savollar (5 va 6) uchun. Savol turiga qarab, unga mos qolipni ishlatasiz.",
        ),
    },
    {
      id: "p12-0-3",
      button: () => "Ketdik!",
      // One message per lesson, arriving one by one; the title in bold.
      items: () =>
        msgs(
          "Oldinda nima bor? Darslar shunday:",
          "1-dars (4 daqiqa) — **Ikki sir**. 4 ball bilan 5 ball orasidagi farqni shu yerda ko’rasiz.",
          "2-dars (14 daqiqa) — **Rasm skeleti**. Har qanday ikki rasmni 45 soniyada tasvirlashga ulgurasiz.",
          "3-dars (12 daqiqa) — **Uchta savol turi**. Qo’shimcha savollarga 30 soniyada javob berasiz.",
          "4-dars (5 daqiqa) — **To’liq 1.2**. Imtihondagidek, vaqt bilan mashq qilasiz.",
          "5-dars (2 daqiqa) — **Imtihon kuni qoidalari**. Har xil vaziyatga tayyor bo’lasiz: nima bo’lsa ham, nima qilishni bilasiz.",
          "6-dars (12 daqiqa, 3 mavzu) — **Mashq va yakuniy sinov**. Osondan qiyinga, oxirgisi xuddi imtihondagidek.",
          "Hammasi ~45 daqiqa. Bir kunda yoki bir necha kunga bo’lib qilsangiz ham bo’ladi.",
        ),
    },
  ],
};
