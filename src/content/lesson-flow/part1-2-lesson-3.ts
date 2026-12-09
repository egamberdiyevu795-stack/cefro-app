import { PATTERNS, SAY_QUESTIONS, followUpsPassed, piece, type Part12MapState } from "./part1-2-pieces";
import { msgs } from "./shared";
import type { LessonContext, LessonFlow, Screen } from "./types";

/**
 * Part 1.2, lesson 3 · Uchta savol turi (~20 min): qo’shimcha savollar (5 va 6). Pair A stays on top of every screen
 * with the question being answered. Answer map (speaking screens only): 4-savol ✓, 5-savol in progress.
 */

// P1.2-B1: one current part. The lesson teaches 5-savol and 6-savol together; 5-savol leads, 6-savol stays empty until lesson 4.
const MAP: Part12MapState = ["done", "progress", undefined];
export const SAY_IDS = ["p12-3-say-1", "p12-3-say-2", "p12-3-say-3"] as const;

/**
 * 3.3: the three patterns, each under its question (“Keyingisi” between them): the pattern card (purple details, green key
 * phrases with glosses, folded O’zbekcha), the model answer, then one more example, one at a time.
 */
export const EXAMPLE_IDS = ["p12-3-ex-sabab", "p12-3-ex-tanlash", "p12-3-ex-ozim"] as const;
const patternScreens: Screen[] = PATTERNS.map((pattern, i) => ({
  id: `p12-3-3-${pattern.key}`,
  part12Map: MAP,
  button: () => (i < PATTERNS.length - 1 ? "Keyingisi" : "Yodlashni boshlash"),
  items: () => [
    ...(i === 0
      ? msgs(
          "Har bir qolip birinchi gapdayoq savolga javob beradi. 1-darsdagi sirni eslang!",
          "Qo’shimcha savollarda murakkab gap tuzaman deb xato qilmang. Soddaroq bo’lsa ham, to’g’ri gapiring: xatosiz oddiy gap xatoli murakkab gapdan yaxshiroq.",
        )
      : []),
    piece({ type: "pictures", pair: "A", label: pattern.label, question: pattern.question }),
    ...pattern.structures.map((st) => piece({ type: "gaps", text: st.gaps, green: st.green, title: st.opener ? `${pattern.label} · ${st.opener}` : pattern.label, glosses: st.glosses, uz: st.uz })),
    piece({ type: "model", text: pattern.model, green: pattern.green, seconds: 25, glosses: pattern.glosses }),
    piece({ type: "examples", examples: [pattern.example], green: pattern.green, seconds: 25 }, EXAMPLE_IDS[i]),
  ],
}));

/** 3.4: the ladder for each pattern in turn (“Qolip 1/3”): 3 levels, 3 times each; a stop point after each. */
const roundScreens: Screen[] = PATTERNS.map((pattern, i) => ({
  id: `p12-3-4-${pattern.key}`,
  title: `Qolip ${i + 1}/3`,
  part12Map: MAP,
  button: () => "Davom etish",
  items: () => [
    piece({ type: "pictures", pair: "A", label: pattern.label, question: pattern.question }),
    piece({ type: "rounds", text: pattern.model, rounds: [1, 2, 3], stop: true }, `p12-3-r-${pattern.key}`),
  ],
}));

/** 3.5: three new questions, one per type, 30 s each. */
const sayScreens: Screen[] = SAY_QUESTIONS.map((q, i) => ({
  id: `p12-3-5-${i + 1}`,
  part12Map: MAP,
  button: () => (i < SAY_QUESTIONS.length - 1 ? "Keyingi savol" : "Davom etish"),
  items: () => [
    piece({ type: "pictures", pair: "A" }),
    ...(i === 0 ? msgs("Navbat sizda! Avval savol turini tanlang, keyin 5 soniya tayyorlanib, 30 soniya gapiring.") : []),
    piece({ type: "follow-up", question: q.text, questionType: q.type }, SAY_IDS[i]),
  ],
}));

export const PART12_LESSON_3: LessonFlow = {
  step: "part-1-2-lesson-3",
  title: "Part 1.2 · 3-dars",
  number: 3,
  next: { href: "/learn/part-1-2-lesson-4", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p12-3-1",
      part12Map: MAP,
      button: () => "Mashq qilish",
      items: () => [
        ...msgs("Qo’shimcha savollar (5 va 6) har xil bo’lsa ham, aslida faqat 3 turga bo’linadi. Turini tanisangiz, qaysi qolipni ishlatishni bilasiz."),
        {
          kind: "card",
          lines: [
            { text: "Sabab — “What are the advantages of…?”, “Why do some people…?”" },
            { text: "Tanlash — “Do you prefer…?”, “Which…?”" },
            { text: "O’zingiz haqingizda — “When did you last…?”, “How often do you…?”" },
          ],
        },
        ...msgs("Namuna savollarda eng ko’p uchraydigani — sabab so’raydigan savollar: har 10 savoldan taxminan 6 tasi."),
      ],
    },
    {
      id: "p12-3-2",
      part12Map: MAP,
      button: () => "Qoliplarni ko’rish",
      items: () => [piece({ type: "type-quiz" }, "p12-3-quiz")],
    },
    ...patternScreens,
    ...roundScreens,
    ...sayScreens,
    {
      id: "p12-3-done",
      part12Map: MAP,
      finish: true,
      button: () => "4-darsga o’tish",
      retry: { label: "Yana urinish", screenId: "p12-3-5-1", when: (ctx) => !followUpsPassed(ctx, SAY_IDS) },
      // The first message depends on the 3.5 result.
      items: (ctx: LessonContext) => [
        followUpsPassed(ctx, SAY_IDS)
          ? { kind: "msg", tone: "good", text: "✓ Tabriklayman! Endi qo’shimcha savollarga 30 soniyada javob berishni bilasiz." }
          : { kind: "msg", text: "Uchta qolipni o’rgandingiz, lekin bu hali to’liq degani emas. Bu normal holat. Yana bir marta urinib ko’ring yoki keyingi darsda mashq qilamiz." },
        ...msgs("Uchta qolipni daftaringizdagi rasm skeleti ostiga yozing.", "Keyingi darsda hammasini birlashtiramiz: imtihondagidek to’liq Part 1.2."),
      ],
    },
  ],
};
