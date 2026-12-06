import type { LessonFlow } from "./types";
import { FIRST_HALF, MAP_2A, MAP_HALF, MAP_START, NEXT_SMALL, ROUND_MSG, msg, msgs, task } from "./part3-shared";
import { modelText } from "./part3-skeleton";

const P = "p3-card-1";

/** Part 3, lesson 2a (Uzbek, from docs/lessons/part3-screens.md): Skelet, 1-qism (KIRISH + TARAFDOR). Practice card 1 on every screen. */
export const PART3_LESSON_2A: LessonFlow = {
  step: "part-3-lesson-2a",
  title: "Part 3 · 2-dars",
  number: 2,
  next: { href: "/learn/part-3-lesson-2b", small: NEXT_SMALL },
  screens: [
    {
      id: "p3-2a-1",
      answerMap: MAP_START,
      button: () => "Misolni ko’rish",
      items: () => [
        msg("Endi javobingizning skeleti. Bu Part 3 ning eng muhim qismi: ballingizga eng ko’p ta’sir qiladigan struktura aynan shu. U har bir mavzuda bir xil bo’ladi, faqat ichidagi fikrlar almashadi."),
        task(P),
        { kind: "p3-skeleton", parts: ["KIRISH", "TARAFDOR", "QARSHI", "XULOSA"], fill: "gaps" },
        msg("Kalit iboralar ballni ko’taradi: ularda murakkab grammatika va bog’lovchi so’zlar bor. Shuning uchun ularni yaxshilab yodlab oling, ular har bir mavzuda kerak bo’ladi."),
        msg("Skelet uzunroq, shuning uchun uni 2 qismga bo’lib yodlaymiz: avval KIRISH va TARAFDOR, keyin QARSHI va XULOSA."),
      ],
    },
    {
      id: "p3-2a-2",
      answerMap: MAP_2A,
      button: () => "Yodlashni boshlash",
      items: () => [
        msg("Mana skelet ishda:"),
        task(P),
        { kind: "p3-skeleton", parts: ["KIRISH", "TARAFDOR", "QARSHI", "XULOSA"], fill: "ideas", audio: { audio: "l2-model-card1", seconds: 105 } },
        msg("Ko’rdingizmi? Skelet o’sha-o’sha. Faqat bo’sh joylarga ekrandagi fikrlar o’z so’zlar bilan qo’yildi."),
      ],
    },
    {
      id: "p3-2a-r1",
      answerMap: MAP_2A,
      items: () => [msg(ROUND_MSG[1]), task(P), { kind: "p3-round", id: "p3-2a-r1", round: 1, parts: FIRST_HALF, advance: true }],
    },
    {
      id: "p3-2a-r2",
      answerMap: MAP_2A,
      button: () => "Keyingisi",
      items: () => [msg(ROUND_MSG[2]), task(P), { kind: "p3-round", id: "p3-2a-r2", round: 2, parts: FIRST_HALF }],
    },
    {
      id: "p3-2a-r3",
      answerMap: MAP_2A,
      button: () => "Keyingisi",
      items: () => [msg(ROUND_MSG[3]), task(P), { kind: "p3-round", id: "p3-2a-r3", round: 3, parts: FIRST_HALF }],
    },
    {
      id: "p3-2a-done",
      finish: true,
      answerMap: MAP_HALF,
      button: () => "2-qismga o’tish",
      items: () => [
        ...msgs("✓ Skeletning birinchi yarmi tayyor!", "Keyingi qismda QARSHI va XULOSA. Ular osonroq bo’ladi, chunki QARSHI xuddi TARAFDOR kabi quriladi."),
      ],
    },
  ],
};

/** The model answer text (what Umid records), exported so tests and the audio manifest agree on it. */
export const MODEL_ANSWER_TEXT = modelText();
