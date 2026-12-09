import { STRUCTURES, needsSecondSet, piece, question, recallPassed, type ApplyConfig, type StructureNo } from "./part1-1-pieces";
import { msgs } from "./shared";
import type { Item, LessonFlow, Screen } from "./types";

/**
 * Part 1.1, lesson 3 · 3 ta kuchli tuzilma (~10 min). One structure per screen group, the same 3 steps each: learn (meaning and
 * where it fits) → spot (the common mistake is a close wrong option) → your sentence (your own facts, said aloud). Then one
 * memorising of the three own sentences, then three real questions. The header counts "Tuzilma 1/3". The spot tasks use the
 * adaptive rule across the three: 1 or fewer right on the first try → one rule card listing the three mistakes, then a second set.
 */

const RETRY = "Qayta urinib ko’ring";
const PROMPT = "Qaysi gap to’g’ri?";

const spotItem = (id: string, options: (typeof STRUCTURES)[number]["spot"]): Item => ({
  kind: "choice",
  id,
  retry: true,
  layout: "stack",
  options: options.map((o, i) => ({
    id: String.fromCharCode(97 + i),
    label: o.text,
    english: true,
    ...(o.correct ? { correct: true, right: [o.note] } : { wrong: [o.note, RETRY] }),
  })),
});

const structureScreens = (n: StructureNo): Screen[] => {
  const s = STRUCTURES[n - 1];
  return [
    {
      id: `p11-3-${n}-learn`,
      card: `s${n}`,
      button: () => "Davom etish",
      items: () => [piece({ type: "structure", n }), ...msgs(PROMPT), spotItem(`p11-3-${n}-spot`, s.spot)],
    },
    {
      id: `p11-3-${n}-own`,
      card: `s${n}`,
      // The next structure's number, or on to the memorising after the last.
      button: () => (n < 3 ? `${n + 1}-tuzilma` : "Yodlashga o’tish"),
      items: () => [piece({ type: "own", n }, `p11-3-${n}-say`)],
    },
  ];
};

/** The three mistakes of the rule card (shown when 1 or fewer of the three were right on the first try). */
const MISTAKES: readonly string[] = [
  "Odam uchun “who”, narsa uchun “which”.",
  "“Although” va “but” bitta gapda birga kelmaydi.",
  "“used to”: oxirida “d” bilan, “I used to…”.",
];

const secondSet: Screen[] = [
  {
    id: "p11-3-x",
    skip: (ctx) => !needsSecondSet(ctx),
    button: () => "Davom etish",
    items: () => [
      ...msgs("Ba’zi tuzilmalarda xato bo’ldi, bu normal. Mana eng ko’p uchraydigan xatolar:"),
      { kind: "card", title: "Eng ko’p xatolar", lines: MISTAKES.map((text) => ({ text })) },
      ...msgs("Endi yana bir marta, yangi gaplar bilan."),
    ],
  },
  ...STRUCTURES.map(
    (s): Screen => ({
      id: `p11-3-x${s.n}`,
      // The extra set counts its own three ("Tuzilma 1/3" again), not the first set's full bar.
      card: `x${s.n}`,
      cardGroup: "second-set",
      skip: (ctx) => !needsSecondSet(ctx),
      button: () => "Davom etish",
      items: () => [...msgs(PROMPT), spotItem(`p11-3-${s.n}-spot2`, s.spot2)],
    }),
  ),
];

const roundScreen = (n: 1 | 2 | 3, intro: string): Screen => ({
  id: `p11-3-r${n}`,
  button: () => "Davom etish",
  items: () => [
    ...msgs(intro),
    ...(n === 3 ? [{ kind: "card", title: "Eslatma", lines: STRUCTURES.map((s) => ({ text: s.hint })) } satisfies Item] : []),
    // A stop point after the third level (“Keyinroq davom etaman”).
    piece({ type: "memo", kind: "own", stage: n, ...(n === 3 && { stop: true }) }, `p11-3-r${n}`, true),
  ],
});

/** 3.a1–3.a3: the structures in real questions. */
const APPLY: ReadonlyArray<ApplyConfig> = [
  {
    question: "Can you describe your room?",
    keys: ["room"],
    help: "formula-structures",
    rows: "structure",
    sample:
      "I have my own room, which is small but cosy. I love it because it is quiet, although it isn't very big. For example, I used to study in the kitchen, but now I do all my homework there.",
  },
  {
    question: "What do you usually do in the evenings?",
    keys: ["evening", "evenings"],
    help: "formula-structures",
    rows: "structure",
    sample:
      "In the evenings, I usually do my homework and then relax with my family. I enjoy this time because it is the calmest part of my day. For example, I used to watch TV until midnight, but now I read for half an hour before bed.",
  },
  {
    question: "Do you like cooking?",
    keys: ["cooking", "cook", "yes", "no", "like", "love"],
    help: "formula-structures",
    rows: "structure",
    sample: "Yes, I do, although I can only cook a few simple dishes. I like it because it helps me forget about my studies. For example, last Sunday I made plov, which my whole family loved.",
  },
];
export const APPLY3_IDS = ["p11-3-a1", "p11-3-a2", "p11-3-a3"] as const;

const applyScreen = (i: 0 | 1 | 2): Screen => ({
  id: APPLY3_IDS[i],
  button: () => (i < 2 ? "Keyingi savol" : "Davom etish"),
  items: () => [
    ...(i === 0 ? msgs("Endi tuzilmalarni haqiqiy savollarda ishlatamiz. Formula bo’yicha javob bering va kamida bitta tuzilma qo’shing.") : []),
    question(APPLY[i].question),
    piece({ type: "apply", apply: APPLY[i] }, APPLY3_IDS[i]),
  ],
});

export const PART11_LESSON_3: LessonFlow = {
  step: "part-1-1-lesson-3",
  title: "Part 1.1 · 3-dars",
  number: 3,
  cardLabel: "Tuzilma",
  next: { href: "/learn/part-1-1-lesson-4", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p11-3-1",
      button: () => "1-tuzilma",
      items: () => [
        ...msgs(
          "Bilasizmi? Part 1.1 da 5 ball olish uchun oddiy grammatika yetmaydi: A2 dan yuqori tuzilmalar kerak. Lekin buning uchun ko’p grammatika o’rganish shart emas.",
          "Men sizga faqat eng kerakli 3 ta tuzilmani beraman. Har biri deyarli har qanday savolga mos keladi. Ularni to’g’ri ishlatsangiz, ortiqcha grammatika va qiyin so’zlarsiz ham “A2 dan yuqori” darajaga chiqishingizga yordam beradi.",
        ),
        {
          kind: "card",
          lines: [
            { text: "1 · …, which / who… — qo’shimcha ma’lumot" },
            { text: "2 · Although…, … — garchi… bo’lsa ham" },
            { text: "3 · I used to…, but now… — avval… endi…" },
          ],
        },
        ...msgs("Har bir javobda 1–2 tasi bo’lsa kifoya. Hammasini bitta javobga tiqmang."),
      ],
    },
    ...STRUCTURES.flatMap((s) => structureScreens(s.n)),
    ...secondSet,
    roundScreen(1, "Mana uchta o’z gapingiz. Ovoz chiqarib o’qing va yodlashga harakat qiling: keyingi bosqichda tuzilma so’zlari yo’qoladi."),
    roundScreen(2, "Zo’r! Endi tuzilma so’zlarining faqat bosh harflari qoldi. Xotiradan aytib ko’ring."),
    roundScreen(3, "Oxirgi bosqich: tuzilma so’zlari yashirin, faqat sizning ma’lumotlaringiz va eslatmalar qoldi."),
    applyScreen(0),
    applyScreen(1),
    applyScreen(2),
    {
      id: "p11-3-done",
      finish: true,
      button: () => "4-darsga o’tish",
      retry: { label: "Yana urinish", screenId: "p11-3-r1", when: (ctx) => !recallPassed(ctx) },
      items: (ctx) => [
        recallPassed(ctx)
          ? { kind: "msg", tone: "good", text: "✓ Tabriklayman! 3 ta kuchli tuzilmani o’z gaplaringizda ishlata olyapsiz." }
          : { kind: "msg", text: "Tuzilmalarni o’rgandingiz. Ammo hali to’liq esda qolmadi, bu normal holat: keyingi darsda ularni har bir javobingizda takrorlaymiz." },
        ...msgs("3 ta tuzilmani daftaringizga yozing, har biriga o’z misolingiz bilan.", "Keyingi darsda eng ko’p so’raladigan 10 ta savolga o’z javoblaringizni tayyorlaymiz."),
      ],
    },
  ],
};
