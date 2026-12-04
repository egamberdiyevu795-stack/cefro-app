import type { Item, LessonContext, LessonFlow, Part3BuildStep } from "./types";
import { NEXT_SMALL, card, msg, task } from "./part3-shared";

const P = "p3-card-3";

/** Lesson 3.3 keeps how many of the 3 points had a full sentence and a reason ("g0"–"g3"). */
export const l3Good = (ctx: Pick<LessonContext, "answers">): number => Number(/^g([0-3])$/.exec(ctx.answers["p3-3-say"] ?? "")?.[1] ?? 0);
/** The honest milestone: 2 or 3 points were a full sentence with a reason. */
export const l3Passed = (ctx: Pick<LessonContext, "answers">): boolean => l3Good(ctx) >= 2;

const wrong = (label: string, note: string): Part3BuildStep["options"][number] => ({ label, correct: false, note });

const FOR_STEP_1: Part3BuildStep = {
  prompt: "Qaysi biri to’liq gap?",
  options: [
    wrong('A · "Less traffic."', "Bu ekrandagi gapning o’zi."),
    { label: 'B · "Free buses can reduce traffic in the city."', correct: true, note: "To’g’ri!" },
    wrong('C · "Traffic is bad."', "Bu juda umumiy, fikrni bermaydi."),
  ],
};
const FOR_STEP_2: Part3BuildStep = {
  prompt: "Endi sabab tanlang:",
  options: [
    { label: '"This is because more people would leave their cars at home."', correct: true },
    { label: '"which means that people would spend less time on the road."', chip: "vaqt", correct: true },
    wrong('"because I like buses."', "Bu faqat o’zingiz haqingizda, sabab emas."),
  ],
};
const AGAINST_STEP_1: Part3BuildStep = {
  prompt: "Endi qarshi tomondan. Qaysi biri to’liq gap?",
  options: [
    wrong('A · "Very expensive for the government."', "Bu ekrandagi gapning o’zi."),
    { label: 'B · "Free transport would cost the government a lot of money."', correct: true, note: "To’g’ri!" },
    wrong('C · "The government is rich."', "Bu fikrning teskarisi."),
  ],
};
const AGAINST_STEP_2: Part3BuildStep = {
  prompt: "Sabab tanlang:",
  options: [
    { label: '"which means that there would be less money for schools and hospitals."', chip: "pul", correct: true },
    { label: '"This is because buses, drivers and fuel are not cheap."', correct: true },
    wrong('"because buses are blue."', "Bu sabab fikrni tushuntirmaydi."),
  ],
};

const build = (id: string, point: string, step1: Part3BuildStep, step2: Part3BuildStep, advance: boolean): Item => ({ kind: "p3-build", id, card: P, point, step1, step2, ...(advance && { advance }) });

/** Part 3, lesson 3 (Uzbek, from docs/lessons/part3-screens.md): Fikrni kengaytirish. Practice card 3 (free public transport) pinned. */
export const PART3_LESSON_3: LessonFlow = {
  step: "part-3-lesson-3",
  title: "Part 3 · 3-dars",
  number: 3,
  next: { href: "/learn/part-3-lesson-4", small: NEXT_SMALL },
  screens: [
    {
      id: "p3-3-1",
      button: () => "Mashq qilish",
      items: () => [
        msg("Ekrandagi fikrlar qisqa bo’ladi: “cleaner air”, “less traffic”. Ular to’liq gap emas."),
        task(P, "cleaner air"),
        card(
          "2 qadam",
          '**1 · To’liq gap qanday bo’ladi:** kim? + can / may / helps → "Free public transport can make the air in cities cleaner."',
          '**2 · Sabab:** "This is because…" yoki "…, which means that…" → "This is because fewer people would drive their own cars."',
        ),
        msg("Ba’zida sabab topish qiyin bo’ladi. Shunday paytlarda shu 5 ta tayyor g’oyadan birini oling: ular deyarli har qanday mavzuga mos keladi."),
        { kind: "p3-reasons", example: "“cleaner air” + sog’liq → \"Free public transport can make the air cleaner, which means that people would be healthier.\"" },
      ],
    },
    {
      id: "p3-3-build-1",
      items: () => [task(P, "less traffic"), build("p3-3-build-1", "less traffic", FOR_STEP_1, FOR_STEP_2, true)],
    },
    {
      id: "p3-3-build-2",
      button: () => "Endi gapirib ko’ring",
      items: () => [task(P, "very expensive for the government"), build("p3-3-build-2", "very expensive for the government", AGAINST_STEP_1, AGAINST_STEP_2, false)],
    },
    {
      id: "p3-3-say",
      items: () => [
        msg("Navbat sizda! Fikrni to’liq gapga aylantiring va sabab qo’shing. Taxminan 10–15 soniya."),
        {
          kind: "p3-say",
          id: "p3-3-say",
          card: P,
          points: [
            { side: "FOR", point: "helps poor families" },
            { side: "AGAINST", point: "buses become overcrowded" },
            { side: "AGAINST", point: "higher taxes for everyone" },
          ],
        },
      ],
      button: () => "Davom etish",
    },
    {
      id: "p3-3-done",
      finish: true,
      button: () => "4-darsga o’tish",
      retry: { label: "Yana urinish", screenId: "p3-3-say", when: (ctx) => !l3Passed(ctx) },
      items: (ctx) => [
        l3Passed(ctx)
          ? msg("✓ Tabriklayman! Endi istalgan qisqa fikrni to’liq gapga aylantirib, sabab qo’sha olasiz.", "good")
          : msg("Usulni o’rgandingiz, lekin hali to’liq chiqmadi, bu normal holat. Yana bir marta urinib ko’ring yoki keyingi darsda mashq qilamiz."),
        msg("5 ta tayyor sababni daftaringizdagi skelet ostiga yozib qo’ying va yodlab oling."),
        msg("Keyingi darsda hammasini birlashtiramiz: skelet + fikrlar + vaqt = to’liq 2 daqiqalik javob."),
      ],
    },
  ],
};
