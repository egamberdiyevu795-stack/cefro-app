import type { IntroContext, IntroExam, LessonFlow } from "./types";

/** Screen 4's second message, by the student's exam date. */
export function examText(exam: IntroExam): string {
  switch (exam.kind) {
    case "days":
      return `Imtihoningizga ${exam.days} kun bor ekan. Kuniga ${exam.minutesPerDay} daqiqa yetarli. Gazini bosing!`;
    case "tomorrow":
      return "Imtihoningiz ertaga! Bugun eng muhim darslarni o’tamiz. Gazini bosing!";
    case "today":
      return "Imtihoningiz bugun! Eng kerakli qoidalarni hozir ko’rib chiqamiz.";
    case "passed":
      return "Imtihon sanangiz o’tib ketgan. Yangi sanani belgilang, reja unga moslashadi.";
    case "none":
      return "Imtihon sanangiz hali aniq emas, shuning uchun sizga 14 kunlik reja tuzdik. Imtihon sanasini belgilasangiz, reja unga moslashadi.";
  }
}

/**
 * One-time CEFRO intro (decided 29 Nov): three universal screens. It can appear before any part's first lesson, so it says
 * nothing about a specific part or score. Final Uzbek text.
 */
export const INTRO_FLOW: LessonFlow = {
  step: "intro",
  title: null,
  number: null,
  next: { href: "/learn/part-2-lesson-0" },
  screens: [
    {
      id: "intro-1",
      title: "CEFRO qanday o’rgatadi?",
      button: () => "Davom etish",
      items: () => [
        {
          kind: "msg",
          text: "Avvalambor, boshqa platformalarga qaraganda Cefro sizga umumiy ingliz tilini o’rgatmaydi. Cefro faqat ballingizni eng tez oshirishga yordam beradigan narsalarni o’rgatadi (tayyor strukturalar, moslashtiriladigan kuchli javob va ballingizni birdan ko’taradigan narsalar).",
        },
        {
          kind: "msg",
          text: "Umumiy ingliz tilingizni oshirishga kurslar va speaking clublar yordam bersa, Cefro sizga natijangizni qisqa vaqtda ko’taradigan “shortcut” (qisqa yo’l)larni o’rgatadi. Ikkisi ham foydali, lekin agar imtihoningiz yaqin bo’lsa, shortcutlar birinchi o’rinda.",
        },
      ],
    },
    {
      id: "intro-2",
      title: "Halollik birinchi o’rinda",
      button: () => "Davom etish",
      items: () => [
        { kind: "msg", text: "“Qisqa yo’l” kuchli B1 va B2 ga yaqin o’quvchilarda eng yaxshi ishlaydi." },
        {
          kind: "msg",
          text: "“Qisqa yo’l” ingliz tilining o’zini kuchaytirishning o’rnini bosmaydi va hech kim sizga ma’lum ball olishingizni va’da qila olmaydi.",
        },
        {
          kind: "msg",
          text: "Men va’da beradigan narsa: darslardan so’ng speakingni ipidan-ignasigacha o’rganasiz. Har bir darsdan so’ng o’sishni albatta sezasiz! Xullas, speakingning “shamani” bo’lasiz.",
        },
      ],
    },
    {
      id: "intro-3",
      title: "Isbot va reja",
      button: () => "Boshladik",
      items: ({ intro }) => [
        {
          kind: "msg",
          text: "Bu metodlarni CEFRO asoschisi, ingliz tili o’qituvchisi tayyorlagan va ularni o’zi ishlatib, Multilevel speaking imtihonidan C1 natijani qayd etgan.",
        },
        { kind: "msg", text: examText(intro.exam) },
      ],
    },
  ],
};

export type { IntroContext };
