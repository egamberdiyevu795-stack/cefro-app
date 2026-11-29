import type { LessonFlow, LessonContext } from "./types";

const HAPPY_DAY = "b2-part2-happy-day";
const ADVICE = "b2-part2-advice-from-someone";

const RETRY = "Qayta urinib ko’ring";

/** Part 2, lesson 1 text (Uzbek): the three questions, and the question-3 trap. */
export const PART2_LESSON_1: LessonFlow = {
  step: "part-2-lesson-1",
  title: "Part 2 · 1-dars",
  number: 1,
  next: { href: "/dashboard", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l1-1",
      button: () => "Misolda ko’rsat",
      items: () => [
        {
          kind: "msg",
          text: "Boshladik! Darsni diqqat bilan kuzating, bu yerda ko’pchilik bilmaydigan bitta sir bor. Part 2 da har doim 3 ta savol bo’ladi.",
        },
        { kind: "msg", text: "Javob berilmagan har bir savol maksimal bahongizni pasaytiradi." },
        {
          kind: "card",
          title: "Part 2 bahosi (5 dan)",
          lines: [
            { text: "3 ta savolga javob → maksimal 4" },
            { text: "2 tasiga javob → maksimal 3" },
            { text: "1 tasiga javob → maksimal 1" },
          ],
        },
        {
          kind: "msg",
          text: "1 va 2-savollar sizning hikoyangiz haqida bo’ladi. 3-savol esa umuman boshqacha savol: odamlar haqidagi fikringizni so’raydi.",
        },
        { kind: "msg", text: "Tuzoq shu yerda: ko’pchilik 3-savolda yana o’z hikoyasini aytib, bir ballni yo’qotadi. Keling, birgalikda ko’rib chiqamiz." },
      ],
    },
    {
      id: "l1-2",
      pinned: { taskId: HAPPY_DAY },
      items: () => [
        {
          kind: "msg",
          text: "Endi sizga topshiriq. Yuqoridagi savollarga qarang va Dilnozaning javobini eshiting. U qaysi savolga javob bermadi?",
        },
        {
          kind: "audio",
          speaker: "Dilnoza",
          seconds: 35,
          text: "My happiest day was my 18th birthday last summer. We were at a restaurant in Tashkent with my whole family. My parents gave me a surprise gift, a new laptop, and all my cousins came. I felt really happy because everyone I love was there. That’s why I will never forget that day.",
        },
        {
          kind: "choice",
          id: "l1-2",
          layout: "row",
          advance: true,
          options: [
            { id: "q1", label: "1-savol" },
            { id: "q2", label: "2-savol" },
            { id: "q3", label: "3-savol", correct: true },
          ],
        },
      ],
    },
    {
      id: "l1-3",
      pinned: { taskId: HAPPY_DAY, marks: ["check", "check", "cross"] },
      button: () => "Keyingisi",
      shape: ({ answers }) => (answers["l1-2"] === "q3" ? "correct" : "mistake"),
      items: ({ answers }) =>
        answers["l1-2"] === "q3"
          ? [
              { kind: "msg", tone: "good", text: "To’g’ri! Dilnoza sovg’a haqida gapirdi, lekin pul va odamlar haqida umumiy fikr aytmadi." },
              { kind: "msg", tone: "good", text: "Ingliz tili yaxshi bo’lsa ham, bir ballni yo’qotdi." },
            ]
          : [
              {
                kind: "msg",
                tone: "mistake",
                text: "Afsuski, unday emas. Chunki 1 va 2-savollarga javob bor: qachon, qayerda, kim bilan, va nima xursand qildi.",
              },
              { kind: "msg", tone: "mistake", text: "Lekin 3-savolga, pul haqidagi umumiy fikrga, javob yo’q." },
            ],
    },
    {
      id: "l1-4",
      pinned: { taskId: HAPPY_DAY, highlight: 3 },
      items: () => [
        { kind: "msg", text: "Bu savol endi biroz qiyinroq. Jasurning javobi oxirini eshiting va savolimga javob bering." },
        {
          kind: "audio",
          speaker: "Jasur",
          text: "...and the best part is that this day cost almost nothing. We just played football in the park. So for me, money was not important that day.",
        },
        { kind: "msg", text: "Jasur 3-savolga javob berdimi?" },
        {
          kind: "choice",
          id: "l1-4",
          layout: "row",
          advance: true,
          options: [
            { id: "yes", label: "Ha" },
            { id: "no", label: "Yo’q", correct: true },
          ],
        },
      ],
    },
    {
      id: "l1-5",
      pinned: { taskId: HAPPY_DAY, highlight: 3 },
      button: () => "Keyingisi",
      shape: ({ answers }) => (answers["l1-4"] === "no" ? "correct" : "mistake"),
      items: ({ answers }) => [
        answers["l1-4"] === "no"
          ? {
              kind: "msg",
              tone: "good",
              text: "To’g’ri! Jasur pul haqida gapirdi, lekin faqat o’zining kuni haqida: ‘for me… that day’. 3-savol esa umuman odamlar haqida so’raydi.",
            }
          : {
              kind: "msg",
              tone: "mistake",
              text: "Afsuski, yo’q. Bu eng ko’p uchraydigan tuzoq: Jasur pul haqida gapirdi, lekin faqat o’zi haqida: ‘for me… that day’.",
            },
        {
          kind: "card",
          lines: [
            { mark: "cross", text: "“for me… that day” → hali ham o’z hikoyasi" },
            { mark: "check", text: "“In general, people…” → umumiy fikr" },
          ],
        },
      ],
    },
    {
      id: "l1-6",
      pinned: { taskId: HAPPY_DAY, highlight: 3 },
      button: () => "Keyingisi",
      items: () => [
        { kind: "msg", text: "Endi Jasurning xatosini o’zingiz tuzatib ko’ring. Qaysi gap Jasurning ballini saqlab qoladi?" },
        {
          kind: "choice",
          id: "l1-6",
          layout: "stack",
          retry: true,
          options: [
            {
              id: "a",
              english: true,
              label: "That day I didn’t spend any money, so I was happy.",
              wrong: ["Bu yana o’z kuni haqida: ‘that day… I’.", RETRY],
            },
            {
              id: "b",
              english: true,
              correct: true,
              label: "In general, money helps people, but it can’t buy real happiness.",
              right: ["To’g’ri! Bu odamlar haqida umumiy fikr."],
            },
            {
              id: "c",
              english: true,
              label: "I like football more than money.",
              wrong: ["Bu o’zi haqida, pul va odamlar haqida emas.", RETRY],
            },
          ],
        },
      ],
    },
    {
      id: "l1-7",
      pinned: { taskId: ADVICE, highlight: 3 },
      button: () => "Keyingisi",
      items: () => [
        { kind: "msg", text: "Yangi savol. Qaysi biri 3-savolga javob?" },
        {
          kind: "choice",
          id: "l1-7",
          layout: "stack",
          retry: true,
          options: [
            {
              id: "a",
              english: true,
              label: "My teacher gave me great advice, and I followed it.",
              wrong: ["Bu o’z hikoyangiz: ‘my teacher… I followed’. 3-savol umuman yoshlar haqida so’raydi.", RETRY],
            },
            {
              id: "b",
              english: true,
              correct: true,
              label: "I think young people should listen to older people, but not always, because times change.",
              right: ["Zo’r! Siz qoidani tushundingiz: 3-savol odamlar haqida."],
            },
            {
              id: "c",
              english: true,
              label: "My father is very old.",
              wrong: ["Bu savolga javob emas: otangiz haqida, maslahat haqida emas.", RETRY],
            },
          ],
        },
      ],
    },
    {
      id: "l1-done",
      finish: true,
      button: () => "2-darsga o’tish",
      shape: () => "correct",
      items: (ctx) => [
        {
          kind: "msg",
          text: "Tabriklayman! 1-dars tugadi. Endi siz Part 2 da ko’pchilik qiladigan xatolarni bilasiz. Endi ularga amal qilsangiz bo’ldi.",
        },
        {
          kind: "card",
          title: "Esda tuting",
          lines: [
            { mark: "check", text: "3 ta savolga ham javob bering." },
            { mark: "check", text: "3-savol = “In general, people…”, “for me…” emas." },
            { text: "(3-savolga qanday javob berishni 5-darsda batafsil o’rganamiz.)" },
          ],
        },
        { kind: "card", lines: [{ mark: "check", text: resultLine(ctx) }] },
        {
          kind: "msg",
          text: "Endi keyingi darsda javobingizni qurishni boshlaymiz: birinchi qism — BOSHI. Bu darsdan so’ng deyarli hamma Part 2 mavzularini qanday boshlashni o’rganib olasiz.",
        },
      ],
    },
  ],
};

/**
 * “Natijangiz: 4 / 4 topshiriq birinchi urinishda ✓”, counting all 4 tasks (1.2, 1.4, 1.6, 1.7); otherwise
 * “N / 4 birinchi urinishda, 4 / 4 bajarildi”. Screens 1.2 and 1.4 are one pick (right or wrong); 1.6 and 1.7 are
 * done when picked right, so a wrong pick there is a retry.
 */
export function resultLine({ answers, mistakes }: LessonContext): string {
  const first = [
    answers["l1-2"] === "q3",
    answers["l1-4"] === "no",
    (mistakes["l1-6"] ?? 0) === 0,
    (mistakes["l1-7"] ?? 0) === 0,
  ].filter(Boolean).length;
  return first === 4 ? "Natijangiz: 4 / 4 topshiriq birinchi urinishda" : `Natijangiz: ${first} / 4 birinchi urinishda, 4 / 4 bajarildi`;
}
