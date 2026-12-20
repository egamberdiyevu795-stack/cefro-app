import { ANSWER_PARTS, bankQuestion, hiddenPassed } from "./part1-1-answers";
import { piece } from "./part1-1-pieces";
import { msgs } from "./shared";
import type { LessonContext, LessonFlow, Screen } from "./types";

/**
 * Part 1.1, lesson 4 · the student's own answers to the 10 most common questions, as two lessons (20 Dec; before: one of 35
 * screens). 4a "Uy, shahar, ustoz" = home + first teacher (questions 1, 2, 3, 4, 8); 4b "Kundalik hayot, ovqat" = daily
 * life + food (5, 6, 7, 10, 9). Each question: build the answer from the sentence bank with the student's facts → say it
 * with first letters (the very first question also once with the text visible); each half ends with a hidden round (its
 * five questions mixed, the answer hidden). Header “Savol 1/5”. What the student types is kept with their progress
 * (domain/lessons/own-words.ts); the picks and results are short ids.
 */

const group = (part: 1 | 2) => `part-${part}`;

/** `warmUp`: say it once with the text visible first. */
const questionScreens = (part: 1 | 2, q: number, last: boolean, warmUp: boolean): Screen[] => {
  const bank = bankQuestion(q);
  const meta = { card: `q${q}`, cardGroup: group(part) };
  return [
    {
      id: `p11-4-q${q}-b`,
      ...meta,
      button: () => "Davom etish",
      items: () => [
        { kind: "card", lines: [{ text: `“${bank.text}”` }] },
        ...msgs(`Bu savolga javobingiz uchun kerak: ${bank.need}.`),
        piece({ type: "build4", q }, `p11-4-q${q}-b`),
      ],
    },
    ...(warmUp
      ? [
          {
            id: `p11-4-q${q}-r1`,
            ...meta,
            button: () => "Davom etish",
            items: () => [piece({ type: "take4", q, round: 1 }, `p11-4-q${q}-r1`)],
          } satisfies Screen,
        ]
      : []),
    {
      id: `p11-4-q${q}-r2`,
      ...meta,
      button: () => (last ? "Davom etish" : "Keyingi savol"),
      items: () => [piece({ type: "take4", q, round: 2 }, `p11-4-q${q}-r2`)],
    },
  ];
};

const hiddenScreen = (part: 1 | 2): Screen => ({
  id: `p11-4-h${part}`,
  cardGroup: group(part),
  button: () => "Davom etish",
  items: () => [
    ...msgs("Endi 5 ta savol aralash tartibda, xuddi imtihondagidek. Javobingiz yashirin: faqat savol ko’rinadi."),
    piece({ type: "hidden", part }, `p11-4-h${part}`),
  ],
});

const passed = (part: 1 | 2) => (ctx: Pick<LessonContext, "answers">) => hiddenPassed(ctx.answers[`p11-4-h${part}`]);
export const part1Passed = passed(1);
export const part2Passed = passed(2);

const LATER = { label: "Keyinroq davom etaman", href: "/dashboard" };

export const PART11_LESSON_4A: LessonFlow = {
  step: "part-1-1-lesson-4a",
  title: "Part 1.1 · 4-dars",
  number: 4,
  next: { href: "/learn/part-1-1-lesson-4b", small: LATER },
  cardLabel: "Savol",
  screens: [
    {
      id: "p11-4-1",
      button: () => "Birinchi savol",
      items: () =>
        msgs(
          "Endi eng ko’p so’raladigan 10 ta savolga o’zingizning javoblaringizni tayyorlaymiz.",
          "Bu tayyor javob emas. Bu — javobingizni kuchliroq qilish yo’llari. Har bir qism uchun o’zingizga yoqqan gapni tanlang va o’z ma’lumotlaringizni qo’ying.",
          "Qancha ko’p kuchli tuzilma ishlatsangiz, javobingiz shuncha kuchli. Muhimi: javob aynan savolga mos bo’lsin.",
        ),
    },
    ...ANSWER_PARTS[0].flatMap((q, i, all) => questionScreens(1, q, i === all.length - 1, i === 0)),
    hiddenScreen(1),
    {
      id: "p11-4-d1",
      finish: true,
      button: () => "2-qism",
      myAnswers: true,
      retry: { label: "Yana urinish", screenId: "p11-4-h1", when: (ctx) => !part1Passed(ctx) },
      items: (ctx) => [
        part1Passed(ctx)
          ? { kind: "msg", tone: "good", text: "✓ 1-qism tayyor! Uy, shahar va o’qituvchi haqidagi savollarga o’z javoblaringiz bor." }
          : { kind: "msg", text: "1-qism tugadi. “!” belgili savollarni yana bir marta takrorlang: “Mening javoblarim” varaqasi har doim ochiq." },
        ...msgs("Keyingi qismda: kundalik hayot va sevimli ovqat."),
      ],
    },
  ],
};

export const PART11_LESSON_4B: LessonFlow = {
  step: "part-1-1-lesson-4b",
  title: "Part 1.1 · 4-dars",
  number: 4,
  next: { href: "/learn/part-1-1-lesson-5", small: LATER },
  cardLabel: "Savol",
  screens: [
    ...ANSWER_PARTS[1].flatMap((q, i, all) => questionScreens(2, q, i === all.length - 1, false)),
    hiddenScreen(2),
    {
      id: "p11-4-done",
      finish: true,
      button: () => "5-darsga o’tish",
      myAnswers: true,
      retry: { label: "Yana urinish", screenId: "p11-4-h2", when: (ctx) => !part2Passed(ctx) },
      items: (ctx) => [
        part2Passed(ctx)
          ? { kind: "msg", tone: "good", text: "✓ Tabriklayman! Eng ko’p so’raladigan 10 ta savolga o’z javoblaringiz tayyor." }
          : { kind: "msg", text: "10 ta javobingiz tayyor, lekin ba’zilari hali to’liq esda qolmadi, bu normal holat. “Mening javoblarim” varaqasini o’qib, yana bir marta urinib ko’ring." },
        ...msgs("Qolgan savollarga esa formula va 5 ta tuzilma bilan javob berasiz: buni 6-darsda mashq qilamiz.", "Keyingi darsda imtihon kuni qoidalari."),
      ],
    },
  ],
};
