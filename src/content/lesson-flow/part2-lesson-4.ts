import { extrasReady } from "@/domain/part2/chunk-rounds";
import { FAILURE, HAPPY_DAY, NOTEBOOK, ROUND_1_MSG, msgs } from "./shared";
import type { LessonFlow, Screen } from "./types";

/** Lesson 4: BOSHI and O’RTASI are done, OXIRI in progress; the timer is at 1:10. */
const T = { boshi: "done", ortasi: "done", oxiri: "progress", timer: 70 } as const satisfies Partial<Screen>;

/** Part 2, lesson 4 text (Uzbek): OXIRI and the flip drill. Starts with the 20-second warm-up (BOSHI and O’RTASI). */
export const PART2_LESSON_4: LessonFlow = {
  step: "part-2-lesson-4",
  title: "Part 2 · 4-dars",
  number: 4,
  next: { href: "/learn/part-2-lesson-5", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l4-warmup",
      ...T,
      button: () => "Davom etish",
      items: () => [
        { kind: "msg", text: "BOSHI va O’RTASI ni ayting. 20 soniya, tayanch so’zlardan:" },
        { kind: "warmup", parts: ["start", "middle"] },
      ],
    },
    {
      id: "l4-1",
      ...T,
      button: () => "Boshladik",
      items: () =>
        msgs(
          "Endi oxirgi qism — OXIRI. U 2-savolga javob beradi va savolga qarab o’zgaradi.",
          "Lekin tashvishlanmang: butun gapni emas, faqat bir nechta so’zni almashtirasiz.",
          "Avval baxtli kun uchun oxirini o’rganamiz, keyin uni boshqa savolga moslashtiramiz.",
        ),
    },
    {
      id: "l4-2",
      ...T,
      pinned: { taskId: HAPPY_DAY, highlight: 2 },
      button: () => "Davom etish",
      ready: ({ extras }) => extrasReady(extras, "university"),
      saveExtras: true,
      items: () => [
        { kind: "msg", text: "Qaysi universitetga kirgansiz yoki kirmoqchisiz? Inglizcha yozing." },
        { kind: "extras-form", form: "university" },
      ],
    },
    {
      id: "l4-3",
      ...T,
      pinned: { taskId: HAPPY_DAY, highlight: 2 },
      items: () => [
        { kind: "chunk", chunk: "end", legend: true },
        { kind: "msg", text: ROUND_1_MSG },
        { kind: "round", id: "l4-r1", round: 1, chunk: "end", advance: true },
      ],
    },
    {
      id: "l4-4",
      ...T,
      pinned: { taskId: HAPPY_DAY, highlight: 2 },
      button: () => "3-bosqich",
      items: () => [
        { kind: "msg", text: "Zo’r, 1-bosqich tayyor!" },
        { kind: "msg", text: "Endi so’zlarning yarmi yashirin. Butun strukturani xotiradan aytib ko’ring." },
        { kind: "round", id: "l4-r2", round: 2, chunk: "end", afterPass: ["Ajoyib! Oxirgi bosqich qoldi: faqat bosh harflar."] },
      ],
    },
    {
      id: "l4-5",
      ...T,
      pinned: { taskId: HAPPY_DAY, highlight: 2 },
      button: () => "Keyingisi",
      items: () => [
        { kind: "msg", text: "✓ 2-bosqich tayyor!" },
        { kind: "msg", text: "Oxirgi bosqich: faqat bosh harflar qoldi. Shundan keyin struktura sizniki." },
        { kind: "round", id: "l4-r3", round: 3, chunk: "end" },
      ],
    },
    {
      id: "l4-6",
      ...T,
      pinned: { taskId: FAILURE, highlight: 2 },
      items: () => [
        { kind: "msg", text: "Yangi savol! Endi xuddi shu oxirini muvaffaqiyatsizlik uchun ayting." },
        { kind: "msg", text: "Faqat ( ) dagi so’zlarni almashtiring. Yordam pastda." },
        { kind: "flip", id: "l4-flip", advance: true },
      ],
    },
    {
      id: "l4-7",
      ...T,
      pinned: { taskId: FAILURE, highlight: 2 },
      button: () => "Davom etish",
      items: () => [
        { kind: "msg", tone: "good", text: "Zo’r! 5 ta so’z almashdi, va oxiri butunlay boshqa savolga javob berdi." },
        {
          kind: "card",
          title: "Biz qilgan ishlar",
          lines: [
            { mark: "check", text: "2-savolga javob berildi (maksimal baho 1 dan 3 ga ko’tarildi)." },
            { mark: "check", text: "Nima noto’g’ri ketdi, aytildi." },
            { mark: "check", text: "Qanday his qildingiz, aytildi." },
          ],
        },
      ],
    },
    {
      id: "l4-done",
      finish: true,
      boshi: "done",
      ortasi: "done",
      oxiri: "done",
      timer: 90,
      fullAnswer: true,
      button: () => "5-darsga o’tish",
      items: () => [
        { kind: "msg", tone: "good", text: "Hikoyangiz to’liq tayyor! 1 daqiqa 30 soniya." },
        { kind: "msg", text: "Endi faqat bitta narsa qoldi: 3-savol, oxirgi 30 soniya. Shundan so’ng javobingiz to’liq 2 daqiqa bo’ladi." },
        NOTEBOOK("OXIRI ni"),
        { kind: "notebook", part: "end" },
      ],
    },
  ],
};
