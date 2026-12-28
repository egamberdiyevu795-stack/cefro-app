import { STRUCTURES, needsSecondSet, piece, recallPassed, type StructureNo } from "./part1-1-pieces";
import { msgs } from "./shared";
import { newLine, PART11_V2_NEW } from "./part1-1-v2-copy";
import type { Item, LessonFlow, Screen } from "./types";

/**
 * Part 1.1, lesson 3 · 5 ta kuchli tuzilma (~8 min). One structure per screen group, the same 3 steps each: learn (meaning and
 * where it fits) → spot (the common mistake is a close wrong option) → your sentence (your own facts, said aloud). Then one
 * recall round with all five (v2, 28 Dec: read aloud, then from memory; the first-letters round is cut). The header counts "Tuzilma 1/5". The spot tasks use the adaptive rule across the five: 2 or
 * fewer right on the first try → one rule card listing the five mistakes, then a second set of five new items (never a third).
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
      // 3.8 follows the fifth: its button (the next structure's number, or on after the last).
      button: () => (n < 5 ? `${n + 1}-tuzilma` : "Davom etish"),
      items: () => [piece({ type: "own", n }, `p11-3-${n}-say`)],
    },
  ];
};

/** The five mistakes of the rule card (shown when 2 or fewer of the five were right on the first try). */
const MISTAKES: readonly string[] = [
  "since + muddat emas, boshlangan vaqt: since 2015.",
  "“used to”: oxirida “d” bilan, “I used to…”.",
  "Odam uchun “who”, narsa uchun “which”.",
  "“Although” va “but” bitta gapda birga kelmaydi.",
  "“more better” emas, “much better”.",
];

const secondSet: Screen[] = [
  {
    id: "p11-3-x",
    skip: (ctx) => !needsSecondSet(ctx),
    button: () => "Davom etish",
    items: () => [
      ...msgs("Ba’zi tuzilmalarda xato bo’ldi, bu normal. Mana besh tuzilmadagi eng ko’p uchraydigan xatolar:"),
      { kind: "card", title: "Eng ko’p xatolar", lines: MISTAKES.map((text) => ({ text })) },
      ...msgs("Endi yana bir marta, yangi gaplar bilan."),
    ],
  },
  ...STRUCTURES.map(
    (s): Screen => ({
      id: `p11-3-x${s.n}`,
      // P1.1-B6: the extra set counts its own five ("Tuzilma 1/5" again), not the first set's full bar.
      card: `x${s.n}`,
      cardGroup: "second-set",
      skip: (ctx) => !needsSecondSet(ctx),
      button: () => "Davom etish",
      items: () => [...msgs(PROMPT), spotItem(`p11-3-${s.n}-spot2`, s.spot2)],
    }),
  ),
];

const roundScreen = (n: 1 | 2 | 3, intro: string, hints = false): Screen => ({
  id: `p11-3-r${n}`,
  button: () => "Davom etish",
  items: () => [
    ...msgs(intro),
    ...(hints ? [{ kind: "card", title: "Eslatma", lines: STRUCTURES.map((s) => ({ text: s.hint })) } satisfies Item] : []),
    // A stop point after round 3 (“Keyinroq davom etaman”).
    piece({ type: "recall", rounds: [n], ...(n === 3 && { stop: true }) }, `p11-3-r${n}`),
  ],
});

export const PART11_LESSON_3: LessonFlow = {
  step: "part-1-1-lesson-3",
  title: "Part 1.1 · 4-dars",
  number: 3,
  cardLabel: "Tuzilma",
  // Lesson 4 (Mening javoblarim) comes with the next part of Part 1.1: until then the last button goes home.
  next: { href: "/learn/part-1-1-lesson-4a", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p11-3-1",
      button: () => "1-tuzilma",
      items: () => [
        ...newLine(PART11_V2_NEW.structuresOpening),
        ...msgs("Mana A2 dan yuqori 5 ta tuzilma. Har biri ko’p savolga mos keladi, shuning uchun 5 tasi yetarli."),
        { kind: "card", lines: STRUCTURES.map((s) => ({ text: `${s.n} · ${s.n === 3 ? "…, which / who…" : s.title}` })) },
        ...msgs("Har bir javobda 1–2 tasi bo’lsa kifoya. Hammasini bitta javobga tiqmang."),
      ],
    },
    ...STRUCTURES.flatMap((s) => structureScreens(s.n)),
    ...secondSet,
    roundScreen(1, "Endi besh gapingizni ovoz chiqarib o’qing."),
    roundScreen(3, "Oxirgi bosqich: tuzilma so’zlari yashirin, faqat sizning ma’lumotlaringiz va eslatmalar qoldi.", true),
    {
      id: "p11-3-done",
      finish: true,
      button: () => "5-darsga o’tish",
      retry: { label: "Yana urinish", screenId: "p11-3-r3", when: (ctx) => !recallPassed(ctx) },
      items: (ctx) => [
        recallPassed(ctx)
          ? { kind: "msg", tone: "good", text: "✓ Tabriklayman! 5 ta kuchli tuzilmani o’z gaplaringizda ishlata olasiz." }
          : { kind: "msg", text: "Tuzilmalarni o’rgandingiz. Hali to’liq esda qolmadi, bu normal holat: keyingi darsda ularni har bir javobingizda takrorlaymiz." },
        ...msgs("5 ta tuzilmani daftaringizga yozing, har biriga o’z misolingiz bilan.", "Keyingi darsda eng ko’p so’raladigan 10 ta savolga o’z javoblaringizni tayyorlaymiz."),
      ],
    },
  ],
};
