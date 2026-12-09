import { piece as p12piece } from "./part1-2-pieces";
import { Q_HOMETOWN, Q_TEACHER, question } from "./part1-1-pieces";
import { msgs } from "./shared";
import type { Item, LessonFlow } from "./types";

/** Part 1.1, lesson 1 · Ikki sir (~3 min): spotting only, no speaking. Every task shows its question in full. */

const good = (text: string): Item => ({ kind: "msg", tone: "good", text });

const Q_WEEKENDS = "What do you usually do at the weekends?";
const RETRY = "Qayta urinib ko’ring";

export const PART11_LESSON_1: LessonFlow = {
  step: "part-1-1-lesson-1",
  title: "Part 1.1 · 1-dars",
  number: 1,
  next: { href: "/learn/part-1-1-lesson-2", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p11-1-1",
      button: () => "1-sir",
      items: () => [
        ...msgs("Part 1.1 jami 5 ball beradi. Baho mana shunday qo’yiladi:"),
        {
          kind: "card",
          title: "Part 1.1 bahosi",
          lines: [
            { text: "5 ball uchun: A2 dan yuqori grammatika va so’zlar + 3 ta savolning hammasiga javob" },
            { text: "4 ball uchun: A2 darajasi + 3 ta savolning hammasiga javob" },
            { text: "3 ball uchun: A2 darajasi + 2 ta savolga javob" },
            { text: "2 va 1 ball: A1 darajasi" },
            { text: "0 ball: gapirmaslik yoki hamma javob mavzudan tashqari (masalan, savolga mos kelmaydigan yodlangan matn)" },
          ],
        },
        ...msgs("Ko’rib turibsizmi, 5 ball uchun ikkita narsa kerak: har bir savolga aynan javob berish va bir nechta A2 dan yuqori tuzilma. Ikkalasini ham hozirgi ingliz tilingiz bilan qila olasiz."),
      ],
    },
    {
      id: "p11-1-2",
      button: () => "2-sir",
      items: () => [
        ...msgs("1-sir: birinchi gapingiz savolga javob bo’lsin. 30 soniya tez tugaydi, ko’pchilik esa savoldan uzoqlashib ketadi."),
        question(Q_WEEKENDS),
        {
          kind: "audio",
          speaker: "Dilnoza",
          seconds: 30,
          listen: true,
          text: "Well, weekends are really important for me, because during the week I am extremely busy with my studies at the lyceum, which takes most of my energy, so by Friday I usually feel exhausted.",
        },
        {
          kind: "audio",
          speaker: "Sherbek",
          seconds: 22,
          listen: true,
          text: "At the weekends, I usually visit my grandparents in the village. I really enjoy it, because we have lunch together and talk for hours. It's the most relaxing part of my week.",
        },
        ...msgs("Qaysi biri savolga javob berdi?"),
        {
          kind: "choice",
          id: "p11-1-answered",
          reveal: true,
          layout: "stack",
          options: [
            {
              id: "dilnoza",
              label: "Dilnoza",
              wrong: ["Afsuski, yo’q. Dilnoza chiroyli gapirdi, hatto “which” ham ishlatdi. Lekin dam olish kunlari nima qilishini aytmadi.", "Uchta savoldan bittasi javobsiz qolsa, maksimal 3 ball. Shuning uchun javob doim birinchi gapda."],
            },
            {
              id: "sherbek",
              label: "Sherbek",
              correct: true,
              right: ["To’g’ri! Sherbek birinchi gapdayoq javob berdi: “At the weekends, I usually visit my grandparents.”", "Uchta savoldan bittasi javobsiz qolsa, maksimal 3 ball. Shuning uchun javob doim birinchi gapda."],
            },
          ],
        },
      ],
    },
    {
      id: "p11-1-4",
      button: () => "Keyingisi",
      items: () => [
        ...msgs("2-sir: ikkala javob ham savolga javob beradi, ikkalasida ham tuzilma bor. Qaysi biri 5 ballga yaqinroq?"),
        question(Q_HOMETOWN),
        {
          kind: "choice",
          id: "p11-1-closer",
          reveal: true,
          layout: "stack",
          options: [
            {
              id: "a",
              label: "A · I'm from Samarkand, it is famous for the Registan. It use to be quiet, but now it is full of tourists. I really like it.",
              english: true,
              wrong: ["Afsuski, yo’q. A da ham tuzilma bor, lekin ikkalasi xato: “…, it is famous” emas, “…, which is famous”; “use to” emas, “used to”. Tuzilma to’g’ri ishlatilgandagina kuchli bo’ladi."],
            },
            {
              id: "b",
              label: "B · I'm from Samarkand, which is famous for the Registan. It used to be quiet, but now it is full of tourists. I really like it.",
              english: true,
              correct: true,
              right: ["To’g’ri! B da ikkita kuchli tuzilma to’g’ri ishlatilgan: “which is famous for…” va “used to…, but now…”."],
            },
          ],
        },
      ],
    },
    {
      id: "p11-1-5",
      button: () => "Keyingisi",
      items: () => [
        ...msgs("Bunday tuzilmalar ko’p emas: eng kerakli 3 tasini 3-darsda o’rganasiz."),
        p12piece({ type: "phrases", phrases: ["which is famous for", "used to…, but now…"] }),
      ],
    },
    {
      id: "p11-1-6",
      // Must be answered correctly to continue: a wrong option fades, “Qayta urinib ko’ring”.
      button: () => "Davom etish",
      items: () => [
        ...msgs("Endi o’zingiz tanlang. Bu savolga eng yaxshi birinchi gap qaysi?"),
        question(Q_TEACHER),
        {
          kind: "choice",
          id: "p11-1-fix",
          retry: true,
          layout: "stack",
          options: [
            {
              id: "a",
              label: "Teachers play a very important role in our lives, because they teach us so many things.",
              english: true,
              wrong: ["Chiroyli gap, lekin umumiy fikr: birinchi o’qituvchingiz haqida emas.", RETRY],
            },
            {
              id: "b",
              label: "My first teacher was Ms Nodira, who taught me to read and write at primary school.",
              english: true,
              correct: true,
              right: ["To’g’ri! Darhol javob, ustiga “who” bilan kuchli tuzilma."],
            },
            {
              id: "c",
              label: "My first teacher was Ms Nodira. She taught me to read and write at primary school.",
              english: true,
              wrong: ["Savolga javob bor, lekin ikkita oddiy gap. “who” bilan bitta gapga qo’shsangiz, kuchli tuzilma bo’ladi.", RETRY],
            },
          ],
        },
      ],
    },
    {
      id: "p11-1-done",
      finish: true,
      button: () => "2-darsga o’tish",
      items: () => [
        good("✓ 1-dars tugadi."),
        { kind: "card", title: "Esda tuting", lines: [{ text: "✓ Birinchi gap = savolga javob." }, { text: "✓ 1–2 ta to’g’ri kuchli tuzilma → 5 ball sari yo’l." }] },
        ...msgs("Keyingi darsda oddiy formulani o’rganamiz: u bilan imtihonda nima deyishni bilmay qolmaysiz."),
      ],
    },
  ],
};
