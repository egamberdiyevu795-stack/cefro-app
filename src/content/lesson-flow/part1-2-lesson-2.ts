import {
  MODEL_A,
  Q4,
  RASM_SAVOLI,
  SKELETON_EXAMPLES,
  SKELETON_GAPS,
  SKELETON_GLOSSES,
  SKELETON_GREEN,
  SKELETON_UZ,
  piece,
  pictureTaskPassed,
  type Part12MapState,
} from "./part1-2-pieces";
import { msgs } from "./shared";
import type { LessonContext, LessonFlow } from "./types";

/**
 * Part 1.2, lesson 2 · Rasm skeleti (~20 min): rasm savoli (4-savol) only. Pair A (indoor vs outdoor sports) with its
 * question on 2.2–2.5, pair H on 2.6 (and pairs I and J as the two examples in 2.3). The answer map shows 4-SAVOL in
 * progress from 2.2.
 */

const MAP: Part12MapState = ["progress", undefined, undefined];
const ON_A = piece({ type: "pictures", pair: "A", label: RASM_SAVOLI, question: Q4 });
export const PICTURE_TASK_ID = "p12-2-say";
export const EXAMPLES_ID = "p12-2-examples";
export const BETTER_TASK_ID = "p12-2-better";
/** Set when 2.6 failed and the student was sent back to 2.4c (once): the second failure goes on to 2.7. */
export const LOOP_ID = "p12-2-loop";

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
        ...msgs("Har bir oddiy so’z uchun yaxshiroq so’zni tanlang."),
        piece({ type: "better-words-task" }, BETTER_TASK_ID),
        piece({ type: "place-words" }),
        ...msgs("Har bir javobda shulardan 2–3 tasini ishlatsangiz yetarli."),
      ],
    },
    {
      id: "p12-2-2",
      part12Map: MAP,
      button: () => "Misolni ko’rish",
      items: () => [
        ...msgs("Mana rasm savoli (4-savol) uchun skelet. Har doim avval birinchi rasmni to’liq tasvirlaysiz, keyin ikkinchisini, oxirida esa farqini aytasiz."),
        piece({ type: "gaps", text: SKELETON_GAPS, green: SKELETON_GREEN, glosses: [...SKELETON_GLOSSES], uz: SKELETON_UZ }),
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
        piece({ type: "model", text: MODEL_A, green: SKELETON_GREEN, seconds: 40, glosses: [...SKELETON_GLOSSES] }),
        ...msgs("Ko’rdingizmi? Faqat siyohrang so’zlar rasmga qarab tanlandi. Qolgani o’sha skelet.", "Endi xuddi shu skeletni boshqa rasmlarda ko’ring:"),
        // The two examples (pairs I and J), one at a time; the black button waits for both.
        piece({ type: "examples", examples: [...SKELETON_EXAMPLES], green: SKELETON_GREEN, seconds: 40 }, EXAMPLES_ID),
      ],
    },
    {
      id: "p12-2-4-r1",
      part12Map: MAP,
      button: () => "Davom etish",
      items: () => [
        ON_A,
        ...msgs("Endi skeletni 3 marta ovoz chiqarib o’qing. Keyin uni xotiradan aytasiz, shuning uchun diqqat bilan o’qing."),
        piece({ type: "rounds", text: MODEL_A, rounds: [1] }, "p12-2-r1"),
      ],
    },
    {
      id: "p12-2-4-r2",
      part12Map: MAP,
      button: () => "Davom etish",
      items: () => [
        ON_A,
        ...msgs("Zo’r, 1-bosqich tayyor! Endi ba’zi so’zlar yashirildi. Har safar boshqa so’zlar yashiriladi: 3 marta ayting."),
        piece({ type: "rounds", text: MODEL_A, rounds: [2] }, "p12-2-r2"),
      ],
    },
    {
      id: "p12-2-4-r3",
      part12Map: MAP,
      button: () => "Davom etish",
      items: () => [
        ON_A,
        { kind: "msg", tone: "good", text: "✓ 2-bosqich tayyor! Oxirgi bosqich: faqat bosh harflar qoldi. 3 marta xotiradan ayting." },
        // A stop point after level 3 (“Keyinroq davom etaman”).
        piece({ type: "rounds", text: MODEL_A, rounds: [3], stop: true }, "p12-2-r3"),
      ],
    },
    {
      id: "p12-2-5",
      part12Map: MAP,
      // After a failed 2.6 the student comes back to 2.4c and goes straight on to 2.6 again: the clock reading is not repeated.
      skip: (ctx) => ctx.answers[LOOP_ID] === "1",
      button: () => "Davom etish",
      items: () => [
        ...msgs("45 soniya juda tez o’tadi. Ko’pchilik birinchi rasm haqida ko’p gapirib yuborib, ikkinchi rasm va farqni tasvirlashga vaqt qolmaydi."),
        piece({ type: "time-marks" }),
        ...msgs(
          "Qoida: Vaqt oraliqlariga qarang va iloji boricha unga amal qilishga harakat qiling. Ya’ni belgilangan vaqtga kelganda gapingizni tugating va darhol keyingi qismga o’ting, birinchi rasm haqida hali aytadigan gapingiz qolgan bo’lsa ham. Faqat bitta rasmni tasvirlash — to’liq bo’lmagan javobga kiradi va ballingizga ta’sir qilishi mumkin.",
        ),
        ON_A,
        piece({ type: "timed-read" }, "p12-2-timing"),
      ],
    },
    {
      id: "p12-2-6",
      part12Map: MAP,
      // A failed try: the message, then back to 2.4c (level 3) once, then 2.6 again. (A second failure goes on to 2.7.)
      button: (ctx) => (looped(ctx) ? "Davom etish" : failed(ctx) ? "3-bosqichni takrorlash" : "Davom etish"),
      nextBack: { screenId: "p12-2-4-r3", when: (ctx) => failed(ctx) && !looped(ctx) },
      items: (ctx: LessonContext) => [
        ...msgs("Skelet yodingizda! Endi uni yangi rasmlarda sinab ko’ramiz: 10 soniya tayyorlanasiz, keyin 45 soniya gapirasiz, xuddi imtihondagidek."),
        piece({ type: "pictures", pair: "H", label: RASM_SAVOLI, question: Q4 }),
        piece({ type: "picture-task", pair: "H" }, PICTURE_TASK_ID),
        ...(failed(ctx) && !looped(ctx)
          ? msgs("Skelet hali to’liq yodlanmadi. Keling, 3-bosqichni yana bir marta takrorlaymiz, keyin qayta urinasiz.")
          : []),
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
          ? { kind: "msg", tone: "good", text: "✓ Tabriklayman! Endi ikki rasmni 45 soniyada tasvirlay olasiz. Lekin shu yerda to’xtab qolmang: esda qolishi uchun yana ozgina mashq kerak." }
          : { kind: "msg", text: "Skeletning asosini o’rgandingiz. Hali to’liq yakunlanmadi, bu normal holat: yana bir marta urinib ko’ring yoki keyingi darslarda mashq qilamiz." },
        ...msgs(
          "Skeletni daftaringizga xotiradan yozing, qavs o’rnini bo’sh qoldiring. Ostiga “Oddiy → yaxshiroq” so’zlarini ham yozib qo’ying.",
          "Endi Part 1.2 ning qo’shimcha savollari qoldi. Keyingi darsda ular uchun uchta javob qolipini o’rganamiz.",
        ),
        piece({ type: "peek", what: "skeleton" }),
      ],
    },
  ],
};

/** 2.6 was answered and did not pass. */
const failed = (ctx: LessonContext): boolean => !!ctx.answers[PICTURE_TASK_ID] && !pictureTaskPassed(ctx, PICTURE_TASK_ID);
/** The student was already sent back to 2.4c once. */
const looped = (ctx: LessonContext): boolean => ctx.answers[LOOP_ID] === "1";
