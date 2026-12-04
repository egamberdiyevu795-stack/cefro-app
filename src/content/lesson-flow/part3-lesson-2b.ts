import type { LessonContext, LessonFlow } from "./types";
import { MAP_2B, MAP_ALL, MAP_HALF, NEXT_SMALL, ROUND_MSG, SECOND_HALF, msg, msgs, task } from "./part3-shared";
import { NOTEBOOK } from "./shared";

const P = "p3-card-1";
/** Round 3 of 2b done with no peek at all (the honest-milestone condition). */
export const l2bPassed = (ctx: Pick<LessonContext, "answers">): boolean => ctx.answers["p3-2b-r3"] === "peek-0";
export const l2bNotebookSkipped = (ctx: Pick<LessonContext, "answers">): boolean => ctx.answers["p3-2b-notebook-skip"] === "skipped";

/** Part 3, lesson 2b (Uzbek, from docs/lessons/part3-screens.md): Skelet, 2-qism (QARSHI + XULOSA), the notebook and the milestone. */
export const PART3_LESSON_2B: LessonFlow = {
  step: "part-3-lesson-2b",
  title: "Part 3 · 2-dars",
  number: 2,
  next: { href: "/learn/part-3-lesson-3", small: NEXT_SMALL },
  screens: [
    {
      id: "p3-2b-1",
      answerMap: MAP_HALF,
      button: () => "O’qishni boshlash",
      items: () => [
        msg("QARSHI xuddi TARAFDOR kabi quriladi. Faqat bog’lovchilar boshqa: On the other hand · First of all · Moreover."),
        task(P),
        { kind: "p3-skeleton", parts: SECOND_HALF, fill: "ideas" },
        msg("XULOSADA esa bitta so’z tanlaysiz: advantages yoki disadvantages. Qaysi tomon sizga kuchliroq tuyulsa, o’shani."),
      ],
    },
    {
      id: "p3-2b-r1",
      answerMap: MAP_2B,
      items: () => [msg(ROUND_MSG[1]), task(P), { kind: "p3-round", id: "p3-2b-r1", round: 1, parts: SECOND_HALF, advance: true }],
    },
    {
      id: "p3-2b-r2",
      answerMap: MAP_2B,
      button: () => "Keyingisi",
      items: () => [msg(ROUND_MSG[2]), task(P), { kind: "p3-round", id: "p3-2b-r2", round: 2, parts: SECOND_HALF }],
    },
    {
      id: "p3-2b-r3",
      answerMap: MAP_2B,
      button: () => "Keyingisi",
      items: () => [msg(ROUND_MSG[3]), task(P), { kind: "p3-round", id: "p3-2b-r3", round: 3, parts: SECOND_HALF }],
    },
    {
      id: "p3-2b-notebook",
      answerMap: MAP_2B,
      button: () => "Yozib bo’ldim",
      skipTo: { label: "Hozir daftarim yo’q", screenId: "p3-2b-done", answerId: "p3-2b-notebook-skip" },
      items: () => msgs("Endi butun skeletni daftaringizga xotiradan yozing. Fikrlar o’rniga bo’sh qavs qoldiring: ( ).", "Qo’lda yozish yodlashga ancha yordam beradi. Shoshilmang, taxminan 5 daqiqa."),
    },
    {
      id: "p3-2b-compare",
      answerMap: MAP_2B,
      button: () => "Tekshirdim",
      skipTo: { label: "Hozir daftarim yo’q", screenId: "p3-2b-done", answerId: "p3-2b-notebook-skip" },
      items: () => [
        { kind: "p3-skeleton", parts: ["KIRISH", "TARAFDOR", "QARSHI", "XULOSA"], fill: "parens" },
        msg("Endi solishtiring. Xato yoki tushib qolgan so’z bo’lsa, o’sha gapni daftaringizga yana bir marta to’g’ri yozing."),
      ],
    },
    {
      id: "p3-2b-done",
      finish: true,
      answerMap: MAP_ALL,
      button: () => "3-darsga o’tish",
      retry: { label: "Yana urinish", screenId: "p3-2b-r3", when: (ctx) => !l2bPassed(ctx) },
      items: (ctx) => [
        l2bPassed(ctx)
          ? msg("✓ Skelet tayyor! Endi har qanday Part 3 mavzusini qanday boshlash va qanday tugatishni bilasiz.", "good")
          : msg("Skeletning asosini o’rgandingiz. Hali to’liq esda qolmadi, bu normal holat: daftaringizdagini takrorlang yoki yana bir marta urinib ko’ring."),
        ...(l2bNotebookSkipped(ctx) ? [NOTEBOOK("skeletni")] : []),
        msg("Bitta muhim ko’nikma qoldi: ekrandagi qisqa fikrni to’liq gapga aylantirish. Keyingi darsda shuni o’rganamiz."),
      ],
    },
  ],
};
