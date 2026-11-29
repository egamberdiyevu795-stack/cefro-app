import type { IntroContext, IntroExam, LessonFlow, PartKey } from "./types";

export const PART2_START_TEXT = (level: string, target: string) =>
  `Part 2 testingizda ${level} oldingiz. Maqsadingiz ${target}. Eng tez o’sishingiz aynan shu yerda, shuning uchun Part 2 dan boshlaymiz.`;

/** "Part 1.1, 1.2 va 3": the parts the student is already good at, written the way the plan writes {Part 1.1, 1.2 va 3}. */
export function strongPartsText(weakest: PartKey, all: PartKey[] = ["1.1", "1.2", "2", "3"]): string {
  const rest = all.filter((p) => p !== weakest);
  const joined = rest.length > 1 ? `${rest.slice(0, -1).join(", ")} va ${rest[rest.length - 1]}` : rest.join("");
  return `Part ${joined}`;
}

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

/** One-time CEFRO intro (decided 29 Nov). Final Uzbek text. */
export const INTRO_FLOW: LessonFlow = {
  step: "intro",
  title: null,
  number: null,
  next: { href: "/learn/part-2-lesson-0" },
  screens: [
    {
      id: "intro-1",
      title: "Qayerdan boshlaymiz?",
      // No test yet: nothing true to say here, so the intro starts at screen 2.
      skip: ({ intro }) => intro.test.kind === "none",
      button: () => "Davom etish",
      items: ({ intro }) => {
        const { test } = intro;
        if (test.kind === "full") {
          return [
            { kind: "msg", text: `Xullas, mock testingizdan ko’rinib turibdiki, eng ko’p ballni Part ${test.weakest} dan yo’qotayotgan ekansiz.` },
            {
              kind: "msg",
              text: `${strongPartsText(test.weakest)} shundoq ham yaxshi. Tezroq natija qilishingiz uchun avval kuchsiz tomoningiz ustida ishlaymiz.`,
            },
            { kind: "results" },
          ];
        }
        if (test.kind === "part2") return [{ kind: "msg", text: PART2_START_TEXT(test.level, test.target) }, { kind: "results" }];
        return [];
      },
    },
    {
      id: "intro-2",
      title: "Cefro qanday o’rgatadi?",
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
      id: "intro-3",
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
      id: "intro-4",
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
