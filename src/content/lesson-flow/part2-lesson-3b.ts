import { NOTEBOOK, ROUND_1_MSG, msgs } from "./shared";
import type { LessonFlow, Screen } from "./types";

/** Lesson 3b: BOSHI is done, O’RTASI in progress; the timer is at 0:40 (the first half of the MIDDLE). */
const T = { boshi: "done", ortasi: "progress", timer: 40 } as const satisfies Partial<Screen>;

/** Part 2, lesson 3b text (Uzbek): O’RTASI, part 2, the join round and the middle milestone. */
export const PART2_LESSON_3B: LessonFlow = {
  step: "part-2-lesson-3b",
  title: "Part 2 · 3-dars",
  number: 3,
  next: { href: "/learn/part-2-lesson-4", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l3b-1",
      ...T,
      button: () => "O’qishni boshlash",
      items: () => [
        ...msgs(
          "Endi mashqning sal qiyinroq joyi keldi. Agar berilgan mashqlarni qilib, yodlab olsangiz, marra sizniki. Ozgina mehnat = katta natija. Harakat qilishga arziydi. To’xtab qolmang!",
          "Bu qism keyinchalik ko’p joylarda juda asqotadi.",
        ),
        { kind: "chunk", chunk: "middle2", legend: true },
      ],
    },
    {
      id: "l3b-2",
      ...T,
      items: () => [
        { kind: "msg", text: ROUND_1_MSG },
        { kind: "round", id: "l3b-r1", round: 1, chunk: "middle2", advance: true },
      ],
    },
    {
      id: "l3b-3",
      ...T,
      button: () => "3-bosqich",
      items: () => [
        { kind: "msg", text: "Zo’r, 1-bosqich tayyor!" },
        { kind: "msg", text: "Endi so’zlarning yarmi yashirin. Butun strukturani xotiradan aytib ko’ring." },
        { kind: "round", id: "l3b-r2", round: 2, chunk: "middle2", afterPass: ["Ajoyib! Oxirgi bosqich qoldi: faqat bosh harflar."] },
      ],
    },
    {
      id: "l3b-4",
      ...T,
      button: () => "Keyingisi",
      items: () => [
        { kind: "msg", text: "✓ 2-bosqich tayyor!" },
        { kind: "msg", text: "Oxirgi bosqich: faqat bosh harflar qoldi. Shundan keyin struktura sizniki." },
        { kind: "round", id: "l3b-r3", round: 3, chunk: "middle2" },
      ],
    },
    {
      id: "l3b-join",
      ...T,
      button: () => "Keyingisi",
      items: () => [
        { kind: "msg", text: "Endi ikkala qismni birga, bir nafasda ayting." },
        { kind: "round", id: "l3b-join", round: 4, chunk: "middle2" },
      ],
    },
    {
      id: "l3b-done",
      finish: true,
      boshi: "done",
      ortasi: "done",
      timer: 70,
      button: () => "4-darsga o’tish",
      items: () => [
        { kind: "msg", tone: "good", text: "Eng muhim qism tayyor! Ballni ko’taradigan barcha grammatika endi sizda." },
        NOTEBOOK("O’RTASI ni"),
        { kind: "notebook", part: "middle" },
        { kind: "msg", text: "Keyingi darsda — OXIRI. U savolga qarab o’zgaradi." },
      ],
    },
  ],
};
