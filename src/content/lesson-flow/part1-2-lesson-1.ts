import { Q4, RASM_SAVOLI, piece } from "./part1-2-pieces";
import { msgs } from "./shared";
import type { Item, LessonFlow } from "./types";

/** Part 1.2, lesson 1 · Ikki sir (~4 min): spotting only, no speaking. Pair B (plane vs train). */

const good = (text: string): Item => ({ kind: "msg", tone: "good", text });
const amber = (text: string): Item => ({ kind: "msg", tone: "mistake", text });

const Q5_B = "What are the advantages of travelling by plane?";
const Q6_B = "Why do some people prefer travelling by train?";

export const PART12_LESSON_1: LessonFlow = {
  step: "part-1-2-lesson-1",
  title: "Part 1.2 · 1-dars",
  number: 1,
  next: { href: "/learn/part-1-2-lesson-2", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p12-1-1",
      button: () => "Boshladik!",
      items: () => [
        ...msgs("Part 1.2 ni ko’pchilik oson deb o’ylaydi va yaxshi tayyorlanmaydi. Natijada 5 ball o’rniga 3 yoki 4 ball oladi."),
        {
          kind: "card",
          title: "Part 1.2 bahosi (5 dan)",
          lines: [
            { text: "B1 darajadagi til + 2 ta savolga javob → 3" },
            { text: "B1 darajadagi til + 3 ta savolga javob → 4" },
            { text: "B1 dan yuqori grammatika va lug’at + 3 ta savolga javob → 5" },
          ],
        },
        ...msgs("Bu darsda ikkita sirni o’rganamiz: birinchisi rasm savoli haqida, ikkinchisi qo’shimcha savollar haqida."),
      ],
    },
    {
      id: "p12-1-2",
      items: () => [
        ...msgs(
          "1-sir: 4 dan 5 ga chiqish uchun B1 dan yuqori grammatika va lug’at kerak. Oddiy gaplar bilan 4 dan yuqori ball olish qiyin.",
          "Lekin buning uchun murakkab gapirish shart emas: 2–3 ta to’g’ri ishlatilgan murakkab tuzilma va bir nechta yaxshiroq so’z yetarli. Ikki javobni solishtirib ko’ring:",
        ),
        piece({ type: "pictures", pair: "B", label: RASM_SAVOLI, question: Q4 }),
        {
          kind: "audio",
          speaker: "A",
          text: "In the first picture, there are some people on a plane. They are sitting and reading. In the second picture, there is a train, and many people are travelling. The plane is faster than the train.",
        },
        {
          kind: "audio",
          speaker: "B",
          text: "In the first picture, I can see passengers on a plane, whereas the second one depicts people travelling by train. In the first one, the passengers appear to be quite relaxed. The most striking difference is that the plane is much faster, while the train is more spacious.",
        },
        ...msgs("Qaysi biri 5 ballga yaqinroq?"),
        {
          kind: "choice",
          id: "p12-1-closer",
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
      id: "p12-1-3",
      button: () => "2-sir",
      items: ({ answers }) => [
        answers["p12-1-closer"] === "b"
          ? good("To’g’ri! B javobda “whereas”, “appear to be” va “while” bor: bular murakkab tuzilmalar. “Depicts”, “spacious” esa B1 dan yuqori so’zlar.")
          : amber("Afsuski, yo’q. A javob ham yaxshi: gaplar to’g’ri va ikkala rasm aytilgan. Lekin hammasi oddiy tuzilmalar: “there are… there is… faster than”. Bu B1 darajasi, ya’ni maksimal 4."),
        ...msgs(
          "Shuning uchun skeletimizdagi ba’zi so’zlar ataylab biroz yuqoriroq darajada: depicts, appear to be, the most striking difference.",
          "Lekin hamma so’zni murakkab qilmaymiz. Noto’g’ri ishlatilgan “chiroyli” so’z ballni pasaytiradi, hamma so’zi kitobiy javob esa yodlanganga o’xshaydi. Shuning uchun har bir javobda 2–3 ta yaxshi so’z yetarli.",
        ),
        piece({ type: "phrases", phrases: ["whereas", "depicts", "appear to be", "spacious", "the most striking difference"] }),
      ],
    },
    {
      id: "p12-1-4",
      items: () => [
        ...msgs(
          "2-sir: qo’shimcha savollarga atigi 30 soniya beriladi. Shuning uchun birinchi gapingiz savolga javob bo’lishi kerak. Aks holda vaqt tugaydi, javob esa hali aytilmagan bo’ladi.",
          "Endi ikki o’quvchini eshiting. Ikkalasi ham 5-savolga javob berdi. Qaysi biri savolga javob berdi deb o’ylaysiz?",
        ),
        piece({ type: "pictures", pair: "B", label: "5-savol", question: Q5_B }),
        {
          kind: "audio",
          speaker: "Dilnoza",
          seconds: 30,
          listen: true,
          text: "Well, nowadays people travel a lot, especially in summer. My family also travels every year, usually to Samarkand. When we choose how to travel, we always compare the price and the time, and I think the biggest advantage of planes is…",
        },
        {
          kind: "audio",
          speaker: "Sherbek",
          seconds: 22,
          listen: true,
          text: "I believe the main advantage is that planes are very fast, which means that people save a lot of time. Another key advantage is that flights are quite comfortable.",
        },
        {
          kind: "choice",
          id: "p12-1-answered",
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
      id: "p12-1-5",
      button: () => "Keyingisi",
      items: ({ answers }) => [
        answers["p12-1-answered"] === "sherbek"
          ? good("To’g’ri! Sherbek birinchi gapdayoq javob berdi: “the main advantage is that planes are very fast”.")
          : amber("Afsuski, yo’q. Dilnoza javobga juda yaqin keldi, lekin aynan afzallikni aytadigan joyda vaqt tugadi."),
        ...msgs(
          "Dilnozaning ingliz tili yaxshi, lekin bu savolga javob berilmagan bo’lib qoladi: 3 ta savoldan biriga javob bo’lmasa, maksimal 3 ball. Sherbek esa birinchi gapda javob berdi, keyin uni tushuntirdi.",
        ),
      ],
    },
    {
      id: "p12-1-6",
      // Must be answered correctly to continue: a wrong option fades, “Qayta urinib ko’ring”.
      button: () => "Davom etish",
      items: () => [
        ...msgs("Endi o’zingiz tanlang. 6-savolga eng yaxshi birinchi gap qaysi?"),
        piece({ type: "pictures", pair: "B", label: "6-savol", question: Q6_B }),
        {
          kind: "choice",
          id: "p12-1-fix",
          retry: true,
          layout: "stack",
          options: [
            {
              id: "a",
              english: true,
              label: "Trains are interesting. I like trains very much.",
              wrong: ["Bu savolga javob emas: odamlar nega poyezdni tanlashini aytmadi.", "Qayta urinib ko’ring"],
            },
            {
              id: "b",
              english: true,
              correct: true,
              label: "I believe the main reason is that trains are cheaper, which means that families can save money.",
              right: ["To’g’ri! Birinchi gapda javob + B1 dan yuqori tuzilma (“which means that”)."],
            },
            {
              id: "c",
              english: true,
              label: "Last year I travelled to Bukhara by train with my family.",
              wrong: ["Bu o’z hikoyangiz. Savol esa odamlar nega poyezdni afzal ko’rishi haqida.", "Qayta urinib ko’ring"],
            },
          ],
        },
      ],
    },
    {
      id: "p12-1-done",
      finish: true,
      button: () => "2-darsga o’tish",
      // Honest: the lesson can only be reached by getting 1.6 right.
      items: () => [
        good("✓ Tabriklayman! 1-dars tugadi."),
        {
          kind: "card",
          title: "Esda tuting",
          lines: [
            { mark: "check", text: "Rasm savoli: 2–3 ta murakkab tuzilma va yaxshiroq so’z → 5 ball sari yo’l." },
            { mark: "check", text: "Qo’shimcha savollar: birinchi gap = savolga javob." },
          ],
        },
        ...msgs("Keyingi darsda rasm savoli uchun tayyor skeletni o’rganamiz."),
      ],
    },
  ],
};
