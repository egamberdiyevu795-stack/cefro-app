import { Q4, RASM_SAVOLI, piece } from "./part1-2-pieces";
import { msgs } from "./shared";
import type { Item, LessonFlow } from "./types";

/** Part 1.2, lesson 1 · Ikki sir (~4 min): spotting only, no speaking. Pair B (plane vs train). */

const good = (text: string): Item => ({ kind: "msg", tone: "good", text });
const amber = (text: string): Item => ({ kind: "msg", tone: "mistake", text });

const ANSWER_A =
  "In the first picture, there are some people on a plane. They are sitting and reading. In the second picture, there is a train, and many people are travelling. The plane is faster than the train.";
const ANSWER_B =
  "In the first picture, I can see passengers on a plane, whereas the second one depicts people travelling by train. In the first one, the passengers appear to be quite relaxed. The most striking difference is that the plane is much faster, while the train is more spacious.";
/** The six above-B1 items of answer B (the student finds 3 of them). */
const ABOVE_B1 = ["whereas", "depicts", "appear to be", "the most striking difference", "while", "spacious"];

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
        ...msgs(
          "Part 1.2 ni ko’pchilik oson deb o’ylaydi va yaxshi tayyorlanmasdan, part o’quvchidan nimani talab qilayotganini o’rganmasdan imtihonga kirib ketadi. Natijada 5 ball o’rniga 3 yoki 4 ball oladi. Bu esa bunday oson part uchun kam hisoblanadi. Shuning uchun keling ishni baholash mezonini o’rganishdan boshlaymiz.",
        ),
        {
          // Phone check 11 Dec: the arrow lines were hard to read, so a ladder (DRAFT rows, Umid to approve).
          kind: "score-ladder",
          title: "Part 1.2 baholash mezoni (5 dan)",
          rows: [
            { score: "3 ball", text: "B1 darajada gapirasiz, 2 ta savolga javob berasiz" }, // DRAFT (Umid to approve)
            { score: "4 ball", text: "B1 darajada gapirasiz, 3 ta savolga ham javob berasiz" }, // DRAFT (Umid to approve)
            { score: "5 ball", text: "3 ta savolga javob + B1 dan yuqori grammatika va so‘zlar", goal: true }, // DRAFT (Umid to approve)
          ],
        },
        ...msgs("Qanday qilib 5 ballni qo’lga kiritishni o’rganib oldik, endi esa darsda ikkita sirni o’rganamiz: birinchisi rasmni to’g’ri tasvirlash haqida, ikkinchisi qo’shimcha savollar haqida."),
      ],
    },
    {
      id: "p12-1-2",
      // Held back until the third right tap (the piece has an id); then the lesson goes on.
      button: () => "Davom etish",
      items: () => [
        ...msgs(
          "1-sir: Boya ko’rganingizdek 4 ball dan 5 ball ga chiqish uchun B1 dan yuqori grammatika va lug’at kerak. Oddiy gaplar bilan 4 dan yuqori ball olish qiyin.",
          "Lekin buning uchun murakkab gapirish shart emas: 2–3 ta to’g’ri ishlatilgan murakkab tuzilma va bir nechta yaxshiroq so’z ishlatish yetarli. Quyidagi ikki javobni solishtirib ko’ring:",
        ),
        piece({ type: "pictures", pair: "B", label: RASM_SAVOLI, question: Q4 }),
        { kind: "audio", speaker: "A", text: ANSWER_A },
        { kind: "audio", speaker: "B", text: ANSWER_B },
        ...msgs("B javobdagi B1 dan yuqori 3 ta iborani toping va bosing."),
        // The student finds 3 of the 6 above-B1 items in answer B; every other word is a plain distractor.
        piece(
          {
            type: "tap-phrases",
            text: ANSWER_B,
            targets: ABOVE_B1,
            need: 3,
            wrong: "Bu oddiy so’z, B1 darajasi. Yana qidirib ko’ring.",
            right: "To’g’ri! Aynan shu iboralar javobni 5 ballga yaqinlashtiradi.",
          },
          "p12-1-found",
        ),
      ],
    },
    {
      id: "p12-1-3",
      button: () => "2-sir",
      // Always the explanation: there is no right or wrong branch any more.
      items: () => [
        ...msgs(
          "B javobda “whereas”, “appear to be” va “while” bor: bular murakkab tuzilmalar. “Depicts”, “spacious” esa B1 dan yuqori so’zlar.",
          "Shuning uchun skeletimizdagi ba’zi so’zlar ataylab biroz yuqoriroq darajada, ularni bir marta yodlab, deyarli hamma speakingda ishlatsangiz boladi: depicts, appear to be, the most striking difference.",
          "Lekin hamma so’zni murakkab qilmaymiz. Noto’g’ri ishlatilgan “chiroyli” so’z ballni pasaytiradi, hamma so’zi kitobiy javob esa yodlanganga o’xshaydi. Shuning uchun har bir javobda 2–3 ta yaxshi so’z yetarli.",
        ),
        piece({ type: "phrases", phrases: ["whereas", "depicts", "appear to be", "spacious", "the most striking difference"] }),
      ],
    },
    {
      id: "p12-1-4",
      items: () => [
        ...msgs(
          "2-sir: qo’shimcha savollarga atigi 30 soniya beriladi. Shuning uchun birinchi gapingiz savolga javob bo’lishi kerak. Aks holda vaqt tugab qolsa, savol javobsiz qolishi mumkin. Bu esa ballingizni pasaytiradi.",
          "Endi ikki o’quvchini eshiting. Ikkalasi ham 5-savolga javob berdi. Qaysi biri savolga javob berdi deb o’ylaysiz?",
        ),
        piece({ type: "pictures", pair: "B", label: "5-savol", question: Q5_B }),
        {
          kind: "audio",
          speaker: "Dilnoza",
          seconds: 30,
          listen: true,
          text: "Well, I think planes are a very popular way to travel nowadays. My family usually flies to Moscow in summer, and the airport in Tashkent has become really modern. Last time, the flight was full and the weather was perfect, so the whole trip was quite memorable for us.",
        },
        {
          kind: "audio",
          speaker: "Sherbek",
          seconds: 28,
          listen: true,
          text: "I believe the main advantage is that planes are very fast, which means that people save a lot of time. For instance, a flight from Tashkent to Nukus takes about two hours, while the train takes almost a whole day.",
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
          : amber("Afsuski, yo’q. Dilnoza ravon gapirdi, lekin bitta ham afzallikni aytmadi. Demak, savolga javob berilmadi."),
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
              correct: true,
              label: "I believe the main reason is that trains are cheaper, which means that families can save money.",
              right: ["To’g’ri! Birinchi gapda javob + B1 dan yuqori tuzilma (“which means that”)."],
            },
            {
              id: "b",
              english: true,
              label: "Trains have been popular in Uzbekistan for many years, especially among families who travel to Samarkand.",
              wrong: ["Bu gap mavzuga yaqin, lekin sababni aytmadi: odamlar nega poyezdni tanlaydi?", "Qayta urinib ko’ring"],
            },
            {
              id: "c",
              english: true,
              label: "Personally, I would definitely choose a train, mainly because I feel much more relaxed there.",
              wrong: ["Bu “Siz qaysi birini tanlaysiz?” degan savolga javob. Savol esa boshqa odamlar haqida: nega ular poyezdni afzal ko’radi?", "Qayta urinib ko’ring"],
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
            { mark: "check", text: "Rasm savoli: 2–3 ta murakkab tuzilma va yaxshiroq so’z → 5 ball sari yo’l degani." },
            { mark: "check", text: "Qo’shimcha savollarga birinchi gapda javob berib uni kengaytirish = ball yo’qotmaslikka olib keladi" },
          ],
        },
        ...msgs("Keyingi darsda rasm savoli uchun tayyor skeletni o’rganamiz."),
      ],
    },
  ],
};
