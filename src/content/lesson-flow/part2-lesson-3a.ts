import { CUES, TRACK, middle1Sentences } from "./answer";
import { middleDetailsReady } from "./details";
import { MIDDLE_FIELDS, ROUND_1_MSG, msgs, notebookMessage } from "./shared";
import type { LessonFlow } from "./types";

/** Part 2, lesson 3a text (Uzbek): O’RTASI, part 1. Starts with the 20-second warm-up (BOSHI). */
export const PART2_LESSON_3A: LessonFlow = {
  step: "part-2-lesson-3a",
  title: "Part 2 · 3-dars",
  number: 3,
  tracker: TRACK.middle,
  next: { href: "/learn/part-2-lesson-3b", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l3a-warmup",
      button: () => "Davom etish",
      items: () => [
        { kind: "msg", text: "Avval 20 soniya isinib olamiz: BOSHI ni tayanch so’zlardan ayting." },
        { kind: "warmup", seconds: 20, cues: [{ chunk: "start", name: "BOSHI", words: CUES.start }] },
      ],
    },
    {
      id: "l3a-1",
      button: () => "Boshladik",
      items: () =>
        msgs(
          "Endi javobingizning eng muhim qismi — O’RTASI. Bu yerda oldingi darslarda aytgan tayyor idea kerak bo’ladi. Ya’ni siz bitta tayyor ideani olasiz, yaxshilab aytishni o’rganib olasiz va uni deyarli hamma mavzuga moslashtirasiz.",
          "Siz uchun tayyor idea ham tayyorlab qo’yganman. Uni hozir ishlatishni o’rgatib qo’yaman.",
          "Xullas, idea bunday: imtihon natijangizni olgan kungacha bo’lgan yo’lingizni aytamiz: ingliz tilini qanday boshlaganingiz va qanchalik harakat qilganingiz.",
          "O’rtasi hech qachon o’zgarmaydi — qaysi savol tushsa ham. Ballni ko’taradigan grammatika va so’zlar aynan shu yerda.",
          "U uzunroq bo’lgani uchun 2 ga bo’ldim. Hozir — 1-qism.",
          "Berilgan strategiyani qancha yaxshi yodlasangiz, uni xohlagan mavzuga tushirish shuncha oson bo’ladi. Shuning uchun o’rta qismni yaxshilab yodlab oling. Bir marta yodlaysiz, hammasiga asqotadi.",
        ),
    },
    {
      id: "l3a-2",
      button: () => "Davom etish",
      ready: ({ details }) => middleDetailsReady(details),
      items: () => [
        { kind: "msg", text: "Ikkita ma’lumot kiriting:" },
        { kind: "form", id: "middle-details", fields: MIDDLE_FIELDS },
      ],
    },
    {
      id: "l3a-3",
      button: () => "Davom etish",
      ready: ({ done }) => !!done["middle1-rounds"],
      items: ({ details }) => [
        { kind: "msg", text: "Yashil gaplar ballni ko’taradi. Qolganini unutsangiz ham, ularni albatta saqlang." },
        { kind: "text", sentences: middle1Sentences(details), legend: ["score"] },
        { kind: "msg", text: ROUND_1_MSG },
        { kind: "rounds", id: "middle1-rounds", chunk: "middle1", sentences: middle1Sentences(details), slow: 2 },
      ],
    },
    {
      id: "l3a-done",
      finish: true,
      tracker: TRACK.middle1Done,
      button: () => "2-qismga o’tish",
      shape: () => "correct",
      items: ({ details }) => [
        { kind: "msg", text: "✓ O’rtasining 1-qismi tayyor!" },
        { kind: "msg", text: "Javobingizning 40 soniyasi tayyor. Yana bitta qismdan so’ng, eng muhim qism ham tugaydi." },
        notebookMessage("O’RTASI ning 1-qismini"),
        { kind: "text", title: "Daftaringizga yozing: O’RTASI, 1-qism", sentences: middle1Sentences(details) },
      ],
    },
  ],
};
