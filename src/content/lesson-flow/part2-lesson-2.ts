import { START_TOPIC, parseStartDetails, startSentences } from "@/domain/part2/start-details";
import { milestoneMessage, NOTEBOOK, ROUND_2_MSG } from "./shared";
import type { LessonFlow } from "./types";

const HAPPY_DAY = "b2-part2-happy-day";

/** The example student of screen 2.3 (Sherbek). */
export const SHERBEK = { exam: "CEFR", year: "2024", age: "18", place: "home", people: "my family" } as const;

/** The student's own START as the four sentences' plain text (the audio card, and what rounds 1–3 ask them to say). */
export const startSentenceTexts = (details: Parameters<typeof startSentences>[1]): string[] =>
  startSentences(START_TOPIC, details).map((pieces) => pieces.map((p) => p.text).join(""));

/** Part 2, lesson 2 text (Uzbek): BOSHI only (~15 s). Screens 2.1–2.6 and the three memorising rounds. */
export const PART2_LESSON_2: LessonFlow = {
  step: "part-2-lesson-2",
  title: "Part 2 · 2-dars",
  number: 2,
  next: { href: "/learn/part-2-lesson-3a", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l2-1",
      boshi: "progress",
      timer: 0,
      button: () => "Strukturani ko’rish",
      items: () => [
        {
          kind: "msg",
          text: "Endi javobingizni qurishni boshlaymiz. Hozir sizga har qanday Part 2 savolini qanday gaplar bilan boshlashni o’rgataman.",
        },
        {
          kind: "msg",
          text: "Reja shunday: har safar bitta idea ishlatamiz va javob boshi har doim bir xil takrorlanadi. Shunda har safar yangi idea, yangi lug’at va grammatika kerak bo’lmaydi.",
        },
        {
          kind: "msg",
          text: "Ideamiz: imtihon natijangizni olgan kun. Chunki CEFR topshiradigan har bir o’quvchi ingliz tilini o’rgangan, bu kun siz uchun haqiqiy va eslab qolish oson.",
        },
        { kind: "msg", text: "Javob boshi atigi ~15 soniya, lekin u 1-savolga javob beradi. Esingizda bo’lsin: bu shablon emas, asos." },
      ],
    },
    {
      id: "l2-2",
      boshi: "progress",
      timer: 0,
      button: () => "Misolni ko’rish",
      items: () => [
        { kind: "msg", text: "Mana o’sha takrorlanadigan boshlanish. Har bir mavzuda aynan shu gaplar bilan boshlaysiz:" },
        { kind: "start", mode: "empty" },
        {
          kind: "msg",
          text: "Faqat [[topic:happy days]] savolga qarab o’zgaradi: happy days, failures, goals… [[gap:imtihon]] [[gap:yil]] [[gap:yosh]] [[gap:joy]] [[gap:kim bilan]] — sizning ma’lumotlaringiz, ular hech qachon o’zgarmaydi.",
        },
      ],
    },
    {
      id: "l2-3",
      boshi: "progress",
      timer: 0,
      pinned: { taskId: HAPPY_DAY, highlight: 1 },
      button: () => "Endi siz",
      items: () => [
        { kind: "msg", text: "Misol uchun, mana bitta savol va shu savol uchun struktura qanday ishlatilishi." },
        { kind: "msg", text: "Bu strukturani o’rganib olsangiz, bir o’q bilan ikki quyonni urasiz:" },
        {
          kind: "msg",
          text: "1-dan, hamma Part 2 mavzulari uchun “intro”, ya’ni kirish gapingiz tayyor bo’ladi. 2-dan, Part 2 ning 1-savoliga ham javob berib ketasiz.",
        },
        { kind: "start", mode: "example" },
        { kind: "msg", text: "Ko’rdingizmi? Faqat bo’sh joylar o’zgardi. Endi navbat sizda!" },
      ],
    },
    {
      id: "l2-4",
      boshi: "progress",
      timer: 0,
      pinned: { taskId: HAPPY_DAY, highlight: 1 },
      button: () => "Javobimni ko’rish",
      ready: ({ details }) => parseStartDetails(details).ok,
      saveDetails: true,
      items: () => [
        { kind: "msg", text: "Endi o’zingiz haqingizda ma’lumot kiriting. Strukturangiz shulardan tuziladi." },
        { kind: "msg", text: "“Qayerda” va “Kim bilan” inglizcha bo’ladi, chunki ular javobingizga to’g’ridan to’g’ri kiradi." },
        { kind: "details-form" },
      ],
    },
    {
      id: "l2-5",
      boshi: "progress",
      timer: 0,
      pinned: { taskId: HAPPY_DAY, highlight: 1 },
      items: () => [
        { kind: "msg", text: "Mana sizning strukturangiz!" },
        {
          kind: "msg",
          text: "Endi uni ovoz chiqarib o’qing. Diqqat: keyingi bosqichda ba’zi so’zlar yashiriladi, shuning uchun eslab qolishga harakat qiling.",
        },
        // U-6 (approved): said once, here, the first time the student works with key phrases.
        { kind: "msg", text: "Maslahat: kalit iborani bossangiz, uni sekin o’qib beraman." },
        { kind: "round", id: "l2-r1", round: 1, advance: true },
      ],
    },
    {
      id: "l2-6",
      boshi: "progress",
      timer: 0,
      pinned: { taskId: HAPPY_DAY, highlight: 1 },
      button: () => "3-bosqich",
      items: () => [
        { kind: "msg", text: ROUND_2_MSG },
        { kind: "round", id: "l2-r2", round: 2, afterPass: ["Ajoyib! Oxirgi bosqich qoldi: so’zlarning faqat bosh harflari qoladi."] },
      ],
    },
    {
      id: "l2-7",
      boshi: "progress",
      timer: 0,
      pinned: { taskId: HAPPY_DAY, highlight: 1 },
      button: () => "Keyingisi",
      items: () => [
        { kind: "msg", text: "✓ 2-bosqich tayyor!" },
        { kind: "msg", text: "Oxirgi bosqich: faqat bosh harflar qoladi. Yana 3 marta bu bosqichni ham qilsangiz, struktura sizniki bo’ladi." },
        { kind: "round", id: "l2-r3", round: 3 },
      ],
    },
    {
      id: "l2-done",
      finish: true,
      boshi: "done",
      timer: 15,
      button: () => "3-darsga o’tish",
      retry: { label: "Yana urinish", screenId: "l2-7", when: ({ roundPeeks }) => roundPeeks[3] !== 0 },
      items: (ctx) => [
        { kind: "msg", tone: "good", text: "Tabriklayman! Javob boshi tayyor." },
        milestoneMessage(ctx.roundPeeks[3] === 0, "Endi istalgan Part 2 mavzusini ishonch bilan boshlay olasiz, va 2 daqiqangizning 15 soniyasi allaqachon tayyor!"),
        NOTEBOOK("BOSHI ni"),
        { kind: "notebook", part: "start" },
        { kind: "msg", text: "Keyingi darsda javobingizning eng muhim qismi — O’RTASI. Ballni aynan u ko’taradi." },
      ],
    },
  ],
};
