import { piece as p12piece } from "./part1-2-pieces";
import { Q_HOMETOWN, Q_TEACHER, question } from "./part1-1-pieces";
import { msgs } from "./shared";
import type { Item, LessonFlow } from "./types";

/** Part 1.1, lesson 1 · Ikki sir (~3 min): spotting only, no speaking. Every task shows its question in full. */

const good = (text: string): Item => ({ kind: "msg", tone: "good", text });
const amber = (text: string): Item => ({ kind: "msg", tone: "mistake", text });
const textCard = (title: string, text: string): Item => ({ kind: "card", title, lines: [{ text }] });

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
        ...msgs("Avval Part 1.1 qanday baholanishini ko’ring:"),
        {
          kind: "card",
          title: "Part 1.1 bahosi (5 dan)",
          lines: [
            { text: "5 · A2 dan yuqori: oddiy grammatika to’g’ri, so’zlar yetarli + 3 ta savolning hammasiga javob" },
            { text: "4 · A2 darajasi + 3 ta savolning hammasiga javob" },
            { text: "3 · A2 darajasi + 2 ta savolga javob" },
            { text: "0 · Gapirmaslik yoki hamma javoblar mavzudan tashqari (masalan, savolga mos kelmaydigan yodlangan matn)" },
          ],
        },
        ...msgs("Ko’rib turibsizmi, 5 ball uchun murakkab ingliz tili shart emas. Ikkita narsa kerak: har bir savolga aynan javob berish va bir nechta A2 dan yuqori tuzilma."),
      ],
    },
    {
      id: "p11-1-2",
      items: () => [
        ...msgs("1-sir: birinchi gapingiz savolga javob bo’lsin. 30 soniya tez tugaydi, ko’pchilik esa savoldan uzoqlashib ketadi."),
        question(Q_WEEKENDS),
        {
          kind: "audio",
          speaker: "Dilnoza",
          seconds: 30,
          listen: true,
          text: "Well, weekends are very important for everyone, because during the week we are really busy. I study at a lyceum, and I have a lot of homework every day, especially in English and maths, so by Friday I usually feel tired and…",
        },
        {
          kind: "audio",
          speaker: "Sherbek",
          seconds: 22,
          listen: true,
          text: "At the weekends, I usually visit my grandparents. Although I am often tired after the week, I always enjoy it, because we have lunch together. It's the best part of my week.",
        },
        ...msgs("Qaysi biri savolga javob berdi?"),
        {
          kind: "choice",
          id: "p11-1-answered",
          advance: true,
          layout: "row",
          options: [
            { id: "dilnoza", label: "Dilnoza" },
            { id: "sherbek", label: "Sherbek", correct: true },
          ],
        },
      ],
    },
    {
      id: "p11-1-3",
      button: () => "2-sir",
      items: ({ answers }) => [
        answers["p11-1-answered"] === "sherbek"
          ? good("To’g’ri! Sherbek birinchi gapdayoq javob berdi: “At the weekends, I usually visit my grandparents.”")
          : amber("Afsuski, yo’q. Dilnoza ravon gapirdi, lekin dam olish kunlari nima qilishini aytib ulgurmadi."),
        ...msgs("Uchta savoldan bittasi javobsiz qolsa, maksimal 3 ball. Shuning uchun javob doim birinchi gapda."),
      ],
    },
    {
      id: "p11-1-4",
      items: () => [
        ...msgs("2-sir: ikkala javob ham savolga javob beradi. Qaysi biri 5 ballga yaqinroq?"),
        question(Q_HOMETOWN),
        textCard("A", "I'm from Samarkand. It is a big and beautiful city. There are many old buildings there. I like my city very much."),
        textCard("B", "I'm from Samarkand, and I have been living there for seventeen years. It's a historic city, which is famous for the Registan. I like it very much."),
        {
          kind: "choice",
          id: "p11-1-closer",
          advance: true,
          layout: "row",
          options: [
            { id: "a", label: "A" },
            { id: "b", label: "B", correct: true },
          ],
        },
      ],
    },
    {
      id: "p11-1-5",
      button: () => "Keyingisi",
      items: ({ answers }) => [
        answers["p11-1-closer"] === "b"
          ? good("To’g’ri! B da ikkita kuchli tuzilma bor: “I have been living there for…” va “which is famous for…”.")
          : amber("Afsuski, yo’q. A javob ham yaxshi: gaplar to’g’ri va savolga javob bor. Lekin hammasi oddiy tuzilmalar, bu A2 darajasi, ya’ni maksimal 4."),
        ...msgs("Bunday tuzilmalar ko’p emas: 5 tasini 3-darsda o’rganasiz."),
        p12piece({ type: "phrases", phrases: ["I have been living there for", "which is famous for", "historic"] }),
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
              label: "Teachers are very important in our life, because they teach us many things.",
              english: true,
              wrong: ["Bu umumiy fikr, birinchi o’qituvchingiz haqida emas.", RETRY],
            },
            {
              id: "b",
              label: "My first teacher was Ms Nodira, who taught me at primary school.",
              english: true,
              correct: true,
              right: ["To’g’ri! Darhol javob, ustiga “who” bilan kuchli tuzilma."],
            },
            {
              id: "c",
              label: "My first teacher was very kind. She was a good teacher.",
              english: true,
              wrong: ["Savolga javob bor, lekin ikkala gap ham oddiy tuzilma: bu A2.", RETRY],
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
        { kind: "card", title: "Esda tuting", lines: [{ text: "✓ Birinchi gap = savolga javob." }, { text: "✓ 1–2 ta kuchli tuzilma → 5 ball sari yo’l." }] },
        ...msgs("Keyingi darsda har qanday savolga 3 ta gapda javob berishni o’rganamiz."),
      ],
    },
  ],
};
