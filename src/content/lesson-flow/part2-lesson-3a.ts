import { extrasReady } from "@/domain/part2/chunk-rounds";
import { NOTEBOOK, ROUND_1_MSG, msgs } from "./shared";
import type { LessonFlow, Screen } from "./types";

/** The tracker while lesson 3 builds the MIDDLE: BOSHI is done, O’RTASI in progress; the timer starts at 0:15. */
const T = { boshi: "done", ortasi: "progress", timer: 15 } as const satisfies Partial<Screen>;

/** Part 2, lesson 3a text (Uzbek): O’RTASI, part 1. Starts with the 20-second warm-up (BOSHI). */
export const PART2_LESSON_3A: LessonFlow = {
  step: "part-2-lesson-3a",
  title: "Part 2 · 3-dars",
  number: 3,
  next: { href: "/learn/part-2-lesson-3b", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l3a-warmup",
      ...T,
      button: () => "Davom etish",
      items: () => [
        { kind: "msg", text: "Avval 20 soniya isinib olamiz: BOSHI ni tayanch so’zlardan ayting." },
        { kind: "warmup", parts: ["start"] },
      ],
    },
    {
      id: "l3a-1",
      ...T,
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
      ...T,
      button: () => "Davom etish",
      ready: ({ extras }) => extrasReady(extras, "middle"),
      saveExtras: true,
      items: () => [
        { kind: "msg", text: "Ikkita ma’lumot kiriting:" },
        { kind: "extras-form", form: "middle" },
      ],
    },
    {
      id: "l3a-3",
      ...T,
      items: () => [
        { kind: "msg", text: "Yashil gaplar ballni ko’taradi. Qolganini unutsangiz ham, ularni albatta saqlang." },
        { kind: "chunk", chunk: "middle1", legend: true },
        { kind: "msg", text: ROUND_1_MSG },
        { kind: "round", id: "l3a-r1", round: 1, chunk: "middle1", advance: true },
      ],
    },
    {
      id: "l3a-4",
      ...T,
      button: () => "3-bosqich",
      items: () => [
        { kind: "msg", text: "Zo’r, 1-bosqich tayyor!" },
        { kind: "msg", text: "Endi so’zlarning yarmi yashirin. Butun strukturani xotiradan aytib ko’ring." },
        { kind: "round", id: "l3a-r2", round: 2, chunk: "middle1", afterPass: ["Ajoyib! Oxirgi bosqich qoldi: faqat bosh harflar."] },
      ],
    },
    {
      id: "l3a-5",
      ...T,
      button: () => "Keyingisi",
      items: () => [
        { kind: "msg", text: "✓ 2-bosqich tayyor!" },
        { kind: "msg", text: "Oxirgi bosqich: faqat bosh harflar qoldi. Shundan keyin struktura sizniki." },
        { kind: "round", id: "l3a-r3", round: 3, chunk: "middle1" },
      ],
    },
    {
      id: "l3a-done",
      finish: true,
      boshi: "done",
      ortasi: "progress",
      timer: 40,
      button: () => "2-qismga o’tish",
      items: () => [
        { kind: "msg", tone: "good", text: "O’rtasining 1-qismi tayyor!" },
        { kind: "msg", text: "Javobingizning 40 soniyasi tayyor. Yana bitta qismdan so’ng, eng muhim qism ham tugaydi." },
        NOTEBOOK("O’RTASI ning 1-qismini"),
        { kind: "notebook", part: "middle1" },
      ],
    },
  ],
};
