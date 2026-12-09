import { ANSWER_PARTS, bankQuestion, hiddenPassed } from "./part1-1-answers";
import { piece } from "./part1-1-pieces";
import { msgs } from "./shared";
import type { LessonContext, LessonFlow, Screen } from "./types";

/**
 * Part 1.1, lesson 4 · Mening javoblarim (2 qism, ~18 min). The student's own answers to the 10 most common questions.
 * Part 1 = home + first teacher (questions 1, 2, 3, 4, 8), part 2 = daily life + food (5, 6, 7, 10, 9). Each question:
 * build the answer from the sentence bank with the student's facts → say it with the text visible → say it with first
 * letters (the 3-level memorising component, 2 levels, at most 3 tries each); each part ends with a hidden round (the five questions mixed, the answer hidden) and a stop point.
 * Header “Savol 1/5” in each part. What the student types stays in this browser tab; the picks and results are short ids.
 */

const group = (part: 1 | 2) => `part-${part}`;

const questionScreens = (part: 1 | 2, q: number, last: boolean): Screen[] => {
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
    {
      id: `p11-4-q${q}-r1`,
      ...meta,
      button: () => "Davom etish",
      items: () => [
        { kind: "card", lines: [{ text: `“${bank.text}”` }] },
        ...msgs("Javobingizni qarab ayting va yodlashga harakat qiling: keyingi aytishda faqat bosh harflar qoladi."),
        piece({ type: "memo", kind: "mine", stage: 1, q }, `p11-4-q${q}-r1`, true),
      ],
    },
    {
      id: `p11-4-q${q}-r2`,
      ...meta,
      button: () => (last ? "Davom etish" : "Keyingi savol"),
      items: () => [
        { kind: "card", lines: [{ text: `“${bank.text}”` }] },
        ...msgs("Endi faqat bosh harflar. Xotiradan ayting."),
        piece({ type: "memo", kind: "mine", stage: 2, q }, `p11-4-q${q}-r2`),
      ],
    },
  ];
};

const hiddenScreen = (part: 1 | 2): Screen => ({
  id: `p11-4-h${part}`,
  cardGroup: group(part),
  button: () => "Davom etish",
  items: () => [
    ...msgs("Endi 5 ta savol aralash tartibda, xuddi imtihondagidek. Javobingiz yashirin. Kerak bo’lsa, har savolda 2 marta “Ko’rish” mumkin."),
    piece({ type: "hidden", part }, `p11-4-h${part}`),
  ],
});

const passed = (part: 1 | 2) => (ctx: Pick<LessonContext, "answers">) => hiddenPassed(ctx.answers[`p11-4-h${part}`]);
export const part1Passed = passed(1);
export const part2Passed = passed(2);

export const PART11_LESSON_4: LessonFlow = {
  step: "part-1-1-lesson-4",
  title: "Part 1.1 · 4-dars",
  number: 4,
  next: { href: "/learn/part-1-1-lesson-5", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  cardLabel: "Savol",
  screens: [
    {
      id: "p11-4-1",
      button: () => "Birinchi savol",
      items: () =>
        msgs(
          "Endi eng ko’p so’raladigan 10 ta savolga o’z javoblaringizni tayyorlaymiz.",
          "Har savolda Javob, Sabab va Misol uchun 3 tadan tayyor gap ko’rsataman. Har qismdan o’zingizga yoqqanini tanlaysiz va o’z ma’lumotlaringizni qo’yasiz.",
          "Hammasini yodlash shart emas: faqat o’zingiz yig’gan 3 gapli javobni yodlaysiz. Har bir gapda kuchli tuzilma bor.",
        ),
    },
    ...ANSWER_PARTS[0].flatMap((q, i, all) => questionScreens(1, q, i === all.length - 1)),
    hiddenScreen(1),
    {
      id: "p11-4-d1",
      button: () => "2-qism",
      myAnswers: true,
      later: true,
      laterHref: "/dashboard",
      retry: { label: "Yana urinish", screenId: "p11-4-h1", when: (ctx) => !part1Passed(ctx) },
      items: (ctx) => [
        part1Passed(ctx)
          ? { kind: "msg", tone: "good", text: "✓ 1-qism tayyor! Uy, shahar va o’qituvchi haqidagi savollarga o’z javoblaringiz bor." }
          : { kind: "msg", text: "1-qism tugadi. “!” belgili savollarni yana bir marta takrorlang: “Mening javoblarim” varaqasi har doim ochiq." },
        ...msgs("Keyingi qismda: kundalik hayot va sevimli ovqat."),
      ],
    },
    ...ANSWER_PARTS[1].flatMap((q, i, all) => questionScreens(2, q, i === all.length - 1)),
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
        ...msgs("Qolgan savollarga formula va 3 ta tuzilma bilan javob berasiz: buni 6-darsda mashq qilamiz.", "Keyingi dars: imtihon kuni qoidalari. Qisqa, lekin muhim."),
      ],
    },
  ],
};
