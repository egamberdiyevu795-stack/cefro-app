import { TRACK, emptyStart, exampleStart, startSentences } from "./answer";
import { startDetailsReady } from "./details";
import { DETAIL_FIELDS, HAPPY_DAY, ROUND_1_MSG, msgs, notebookMessage } from "./shared";
import type { LessonFlow } from "./types";

/** Part 2, lesson 2 text (Uzbek): BOSHI only (the START, ~15 s). */
export const PART2_LESSON_2: LessonFlow = {
  step: "part-2-lesson-2",
  title: "Part 2 · 2-dars",
  number: 2,
  tracker: TRACK.start,
  next: { href: "/learn/part-2-lesson-3a", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l2-1",
      button: () => "Strukturani ko’rish",
      items: () =>
        msgs(
          "Endi javobingizni qurishni boshlaymiz. Hozir sizga har qanday Part 2 savolini qanday gaplar bilan boshlashni o’rgataman.",
          "Reja shunday: har safar bitta idea ishlatamiz va javob boshi har doim bir xil takrorlanadi. Shunda har safar yangi idea, yangi lug’at va grammatika kerak bo’lmaydi.",
          "Ideamiz: imtihon natijangizni olgan kun. Chunki CEFR topshiradigan har bir o’quvchi ingliz tilini o’rgangan, bu kun siz uchun haqiqiy va eslab qolish oson.",
          "Javob boshi atigi ~15 soniya, lekin u 1-savolga javob beradi. Esingizda bo’lsin: bu shablon emas, asos.",
        ),
    },
    {
      id: "l2-2",
      button: () => "Misolni ko’rish",
      items: () => [
        { kind: "msg", text: "Mana o’sha takrorlanadigan boshlanish. Har bir mavzuda aynan shu gaplar bilan boshlaysiz:" },
        { kind: "text", sentences: emptyStart(), q: 1 },
        {
          kind: "msg",
          text: "Faqat (▢) savolga qarab o’zgaradi: happy days, failures, goals… [▢] — sizning ma’lumotlaringiz, ular hech qachon o’zgarmaydi.",
        },
      ],
    },
    {
      id: "l2-3",
      pinned: { taskId: HAPPY_DAY, highlight: 1 },
      button: () => "Endi siz",
      items: () => [
        { kind: "msg", text: "Misol uchun, mana bitta savol va shu savol uchun struktura qanday ishlatilishi." },
        { kind: "msg", text: "Bu strukturani o’rganib olsangiz, bir o’q bilan ikki quyonni urasiz:" },
        {
          kind: "msg",
          text: "1-dan, hamma Part 2 mavzulari uchun “intro”, ya’ni kirish gapingiz tayyor bo’ladi. 2-dan, Part 2 ning 1-savoliga ham javob berib ketasiz.",
        },
        {
          kind: "audio",
          speaker: "Aziz",
          seconds: 15,
          q: 1,
          listen: true,
          text: "I have had many happy days, but this one is special for me. It was the day when I got my CEFR exam result. This happened in 2024, when I was 18 years old. I was at home with my family when I saw the result.",
          sentences: exampleStart(),
        },
        { kind: "msg", text: "Ko’rdingizmi? Faqat bo’sh joylar o’zgardi. Endi navbat sizda!" },
      ],
    },
    {
      id: "l2-4",
      pinned: { taskId: HAPPY_DAY, highlight: 1 },
      button: () => "Javobimni ko’rish",
      ready: ({ details }) => startDetailsReady(details),
      items: () => [
        { kind: "msg", text: "Endi o’zingiz haqingizda ma’lumot kiriting. Strukturangiz shulardan tuziladi." },
        { kind: "msg", text: "“Qayerda” va “Kim bilan” inglizcha bo’ladi, chunki ular javobingizga to’g’ridan to’g’ri kiradi." },
        { kind: "form", id: "start-details", fields: DETAIL_FIELDS },
      ],
    },
    {
      id: "l2-5",
      pinned: { taskId: HAPPY_DAY, highlight: 1 },
      button: () => "Davom etish",
      ready: ({ done }) => !!done["start-rounds"],
      items: ({ details }) => [
        { kind: "msg", text: "Mana sizning strukturangiz!" },
        { kind: "text", sentences: startSentences(details), q: 1, legend: ["score"] },
        { kind: "msg", text: ROUND_1_MSG },
        { kind: "rounds", id: "start-rounds", chunk: "start", sentences: startSentences(details), q: 1 },
      ],
    },
    {
      id: "l2-6",
      finish: true,
      tracker: TRACK.startDone,
      button: () => "3-darsga o’tish",
      shape: () => "correct",
      items: ({ details }) => [
        { kind: "msg", text: "✓ Tabriklayman! Javob boshi tayyor." },
        { kind: "msg", text: "Endi istalgan Part 2 mavzusini ishonch bilan boshlay olasiz, va 2 daqiqangizning 15 soniyasi allaqachon tayyor!" },
        notebookMessage("BOSHI"),
        { kind: "text", title: "Daftaringizga yozing: BOSHI", sentences: startSentences(details) },
        { kind: "msg", text: "Keyingi darsda javobingizning eng muhim qismi — O’RTASI. Ballni aynan u ko’taradi." },
      ],
    },
  ],
};
