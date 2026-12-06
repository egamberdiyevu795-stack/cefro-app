import { MODEL_A, Q4, RASM_SAVOLI, SKELETON_GAPS, SKELETON_GREEN, piece, pictureTaskPassed, type Part12MapState } from "./part1-2-pieces";
import { msgs } from "./shared";
import type { LessonContext, LessonFlow } from "./types";

/**
 * Part 1.2, lesson 2 · Rasm skeleti (~14 min): rasm savoli (4-savol) only. Pair A (indoor vs outdoor sports) with its
 * question on 2.2–2.5, pair B on 2.6. The answer map shows 4-SAVOL in progress from 2.2.
 */

const MAP: Part12MapState = ["progress", undefined, undefined];
const ON_A = piece({ type: "pictures", pair: "A", label: RASM_SAVOLI, question: Q4 });
export const PICTURE_TASK_ID = "p12-2-say";

export const PART12_LESSON_2: LessonFlow = {
  step: "part-1-2-lesson-2",
  title: "Part 1.2 · 2-dars",
  number: 2,
  next: { href: "/learn/part-1-2-lesson-3", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p12-2-1",
      button: () => "Skeletni ko’rish",
      items: () => [
        ...msgs("Aslida rasmni tasvirlash uchun ko’p so’z kerak emas. Faqat to’g’ri so’zlarni ishlatish kerak: kim, nima qilyapti, qayerda va qanday ko’rinadi."),
        piece({ type: "better-words" }),
        piece({ type: "place-words" }),
        ...msgs("Har bir javobda shulardan 2–3 tasini ishlatsangiz yetarli."),
      ],
    },
    {
      id: "p12-2-2",
      part12Map: MAP,
      button: () => "Misolni ko’rish",
      items: () => [
        ...msgs("Mana rasm savoli (4-savol) uchun skelet. Avval birinchi rasmni to’liq tasvirlaysiz, keyin ikkinchisini, oxirida esa farqini aytasiz."),
        piece({ type: "gaps", text: SKELETON_GAPS, green: SKELETON_GREEN }),
        ...msgs("Kalit iboralar ballni ko’taradi: “appear to be”, “In contrast” va “while” B1 dan yuqori tuzilmalar. Shuning uchun ularni yaxshilab yodlab oling."),
      ],
    },
    {
      id: "p12-2-3",
      part12Map: MAP,
      button: () => "Yodlashni boshlash",
      items: () => [
        ...msgs("Mana skelet ishda:"),
        ON_A,
        piece({ type: "model", text: MODEL_A, green: SKELETON_GREEN, seconds: 40 }),
        ...msgs("Ko’rdingizmi? Faqat qavs ichidagilar rasmga qarab tanlandi. Qolgani o’sha skelet."),
      ],
    },
    {
      id: "p12-2-4-r1",
      part12Map: MAP,
      button: () => "Davom etish",
      items: () => [
        ON_A,
        ...msgs("Endi uni ovoz chiqarib o’qing. Diqqat: keyingi bosqichlarda skelet so’zlari asta-sekin yashiriladi."),
        piece({ type: "rounds", text: MODEL_A, rounds: [1] }, "p12-2-r1"),
      ],
    },
    {
      id: "p12-2-4-r2",
      part12Map: MAP,
      button: () => "Davom etish",
      items: () => [
        ON_A,
        ...msgs("Zo’r, 1-bosqich tayyor! Endi skelet so’zlarining faqat bosh harflari qoldi. Xotiradan aytib ko’ring."),
        piece({ type: "rounds", text: MODEL_A, rounds: [2] }, "p12-2-r2"),
      ],
    },
    {
      id: "p12-2-4-r3",
      part12Map: MAP,
      button: () => "Davom etish",
      items: () => [
        ON_A,
        { kind: "msg", tone: "good", text: "✓ 2-bosqich tayyor! Oxirgi bosqich: skelet butunlay yashirin." },
        // A stop point after round 3 (“Keyinroq davom etaman”).
        piece({ type: "rounds", text: MODEL_A, rounds: [3], stop: true }, "p12-2-r3"),
      ],
    },
    {
      id: "p12-2-5",
      part12Map: MAP,
      button: () => "Davom etish",
      items: () => [
        ...msgs(
          "45 soniya juda tez o’tadi. Ko’pchilik birinchi rasm haqida gapirib qoladi, ikkinchi rasm va farqqa esa vaqt qolmaydi.",
        ),
        piece({ type: "time-marks" }),
        ...msgs(
          "Qoida: belgi kelganda gapingizni tugating va darhol keyingi qismga o’ting, birinchi rasm haqida hali aytadigan gapingiz qolgan bo’lsa ham. Faqat bitta rasmni tasvirlash — to’liq bo’lmagan javob.",
        ),
        ON_A,
        piece({ type: "timed-read" }, "p12-2-timing"),
      ],
    },
    {
      id: "p12-2-6",
      part12Map: MAP,
      button: () => "Davom etish",
      items: () => [
        ...msgs("Skelet yodingizda! Endi uni yangi rasmlarda sinab ko’ramiz: 10 soniya tayyorlanasiz, keyin 45 soniya gapirasiz, xuddi imtihondagidek."),
        piece({ type: "pictures", pair: "B", label: RASM_SAVOLI, question: Q4 }),
        piece({ type: "picture-task", pair: "B" }, PICTURE_TASK_ID),
      ],
    },
    {
      id: "p12-2-done",
      part12Map: MAP,
      finish: true,
      button: () => "3-darsga o’tish",
      retry: { label: "Yana urinish", screenId: "p12-2-6", when: (ctx) => !pictureTaskPassed(ctx, PICTURE_TASK_ID) },
      // The first message depends on the 2.6 result (no claim the student hasn't just shown).
      items: (ctx: LessonContext) => [
        pictureTaskPassed(ctx, PICTURE_TASK_ID)
          ? { kind: "msg", tone: "good", text: "✓ Tabriklayman! Endi ikki rasmni 45 soniyada tasvirlay olasiz. Lekin shu yerda to’xtamang: esda qolishi uchun yana ozgina mashq kerak." }
          : { kind: "msg", text: "Skeletning asosini o’rgandingiz. Hali to’liq chiqmadi, bu normal holat: yana bir marta urinib ko’ring yoki keyingi darslarda mashq qilamiz." },
        ...msgs(
          "Skeletni daftaringizga xotiradan yozing, qavs o’rnini bo’sh qoldiring. Ostiga “Oddiy → yaxshiroq” so’zlarini ham yozib qo’ying.",
          "Endi Part 1.2 ning qo’shimcha savollari qoldi. Keyingi darsda ular uchun uchta javob qolipini o’rganamiz.",
        ),
        piece({ type: "peek", what: "skeleton" }),
      ],
    },
  ],
};
