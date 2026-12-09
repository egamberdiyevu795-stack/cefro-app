import {
  BREAKFAST_ANSWER,
  FORMULA,
  Q_BREAKFAST,
  Q_FREE_TIME,
  Q_HOMETOWN,
  Q_HOME_OR_OUT,
  Q_MORNING,
  SAMPLE_HOMETOWN,
  SAMPLE_HOME_OR_OUT,
  SAMPLE_MORNING,
  applyFormulaOk,
  decodeApply,
  decodeTake11,
  piece,
  question,
  take11Passed,
  type Part11MapState,
} from "./part1-1-pieces";
import { msgs } from "./shared";
import type { LessonContext, LessonFlow, Screen } from "./types";

/**
 * Part 1.1, lesson 2 · Javob formulasi (~10 min). Order: intro → a first answer with no help (tested: a student who already
 * uses the formula gets a second question and may skip to lesson 3) → the formula → what is missing → building → 3 levels of
 * memorising → two new questions (describing, an opinion) → the end. The answer map shows 1-SAVOL in progress from here.
 */

const MAP: Part11MapState = ["progress", undefined, undefined];
export const BASELINE_ID = "p11-2-base";
export const SHORTCUT_ID = "p11-2-1b";
export const APPLY_IDS = ["p11-2-8", "p11-2-9"] as const;

/** 2.1 showed Javob + Sabab + Misol: 2.1b asks one more question. */
export const baselineFormula = (ctx: Pick<LessonContext, "answers">): boolean => take11Passed(decodeTake11(ctx.answers[BASELINE_ID]));
/** 2.1b passed too: lesson 2 is marked done and the student goes straight to lesson 3. */
export const shortcutDone = (ctx: Pick<LessonContext, "answers">): boolean => take11Passed(decodeTake11(ctx.answers[SHORTCUT_ID]));
/** Lesson 2's milestone: the formula (Javob, Sabab, Misol) was heard in both new questions. */
export const lesson2Passed = (ctx: Pick<LessonContext, "answers">): boolean => APPLY_IDS.every((id) => applyFormulaOk(decodeApply(ctx.answers[id])));

const later = (screen: Screen): Screen => ({ ...screen, part11Map: MAP, skip: shortcutDone });

const memoScreen = (stage: 1 | 2 | 3, text: string): Screen =>
  later({
    id: `p11-2-m${stage}`,
    button: () => "Davom etish",
    items: () => [...msgs(text), question(Q_FREE_TIME), piece({ type: "memo", kind: "answer", stage }, `p11-2-m${stage}`, true)],
  });

export const PART11_LESSON_2: LessonFlow = {
  step: "part-1-1-lesson-2",
  title: "Part 1.1 · 2-dars",
  number: 2,
  next: { href: "/learn/part-1-1-lesson-3", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "p11-2-0",
      part11Map: MAP,
      button: () => "Boshladik",
      items: () =>
        msgs(
          "Bu darsdagi usul oddiy va ko’pchilikka tanish. Lekin imtihonda nima deyishni bilmay, to’xtab qolsangiz, aynan shu usul sizni qutqaradi.",
          "Agar uni allaqachon bilsangiz, birinchi javobingizdayoq ko’rinadi. Unda sizni qisqa yo’ldan olib o’taman.",
        ),
    },
    {
      id: "p11-2-1",
      part11Map: MAP,
      button: () => "Davom etish",
      items: () => [
        ...msgs("Avval hech qanday yordamsiz bitta savolga javob bering. Shu javobga qarab, darsni to’liq o’tasizmi yoki qisqa yo’ldanmi, aniqlayman."),
        question(Q_FREE_TIME),
        piece({ type: "baseline", question: Q_FREE_TIME, watch: ["free time"] }, BASELINE_ID),
      ],
    },
    {
      id: "p11-2-1b",
      part11Map: MAP,
      // Only for a student whose first answer had Javob + Sabab + Misol.
      skip: (ctx) => !baselineFormula(ctx),
      button: (ctx) => (!ctx.answers[SHORTCUT_ID] ? "Davom etish" : shortcutDone(ctx) ? "3-darsga o’tish" : "Darsni davom ettirish"),
      items: (ctx) => [
        ...msgs("Zo’r! Siz bu usulni allaqachon qo’llayapsiz: javobingizda javob, sabab va misol bor edi.", "Yana bitta yangi savol bilan tekshiramiz."),
        question(Q_MORNING),
        piece({ type: "baseline", question: Q_MORNING, watch: ["prefer", "morning", "evening"] }, SHORTCUT_ID),
        ...(ctx.answers[SHORTCUT_ID]
          ? shortcutDone(ctx)
            ? msgs("Bu dars siz uchun takror bo’lardi. To’g’ri 3-darsga o’tamiz.")
            : msgs("Bu safar to’liq chiqmadi. Darsni o’tsangiz, ko’proq foyda bo’ladi.")
          : []),
      ],
    },
    later({
      id: "p11-2-2",
      button: () => "Mashq qilish",
      items: () => [
        ...msgs("Endi Part 1.1 savollariga 3 ta gapda javob berish usulini o’rganamiz:"),
        {
          kind: "card",
          title: "Javob formulasi",
          lines: [
            { text: "1 · Javob — savolga to’g’ridan-to’g’ri javob." },
            { text: "2 · Sabab — nega? (because…)" },
            { text: "3 · Misol — masalan? (for example…, bitta aniq holat)" },
          ],
        },
        ...msgs(`Misol, savol “${Q_BREAKFAST}”:`),
        piece({ type: "tagged", question: Q_BREAKFAST, sentences: BREAKFAST_ANSWER }),
        ...msgs("3 ta gap taxminan 25 soniya. 30 soniyaga bemalol sig’adi."),
      ],
    }),
    later({
      id: "p11-2-3",
      button: () => "Keyingisi",
      items: () => [piece({ type: "quiz" }, "p11-2-quiz")],
    }),
    later({
      id: "p11-2-4a",
      button: () => "Yodlashni boshlash",
      items: () => [
        ...msgs("Endi 1-savolga qaytamiz. Gaplarni formula tartibida tering:"),
        question(Q_FREE_TIME),
        piece({ type: "build" }, "p11-2-build"),
        ...msgs("Endi shu javobni yodlaymiz. Avval qarab aytasiz, keyin so’zlar asta-sekin yo’qoladi."),
      ],
    }),
    memoScreen(1, "Javobni qarab, ovoz chiqarib ayting. Shu payt yodlashga harakat qiling: keyingi bosqichda ba’zi so’zlar yo’qoladi."),
    memoScreen(2, "Ba’zi so’zlar yashirildi. Esingizdan aytib ko’ring."),
    memoScreen(3, "Faqat bosh harflar qoldi. Xuddi imtihondagidek: 5 soniya tayyorlanish, 30 soniya gapirish."),
    later({
      id: "p11-2-8",
      button: () => "Davom etish",
      items: () => [
        ...msgs("Endi yangi savol. Bu safar tayyor javob yo’q: formulaga qarab, o’zingiz tuzing. Gap boshlanishlari pastda turibdi."),
        question(Q_HOMETOWN),
        piece({ type: "apply", apply: { question: Q_HOMETOWN, keys: ["from", "born", "hometown"], help: "starters", rows: "formula", sample: SAMPLE_HOMETOWN } }, APPLY_IDS[0]),
      ],
    }),
    later({
      id: "p11-2-9",
      button: () => "Davom etish",
      items: (ctx) => {
        // A student who got the second question in 2.1b gets another one here.
        const alt = !!ctx.answers[SHORTCUT_ID];
        const q = alt ? Q_HOME_OR_OUT : Q_MORNING;
        return [
          ...msgs("Oxirgisi: fikringizni so’raydigan savol. Endi faqat formula ko’rinadi."),
          question(q),
          piece(
            { type: "apply", apply: { question: q, keys: alt ? ["prefer", "home", "outside"] : ["prefer", "morning", "evening"], help: "formula", rows: "formula", sample: alt ? SAMPLE_HOME_OR_OUT : SAMPLE_MORNING } },
            APPLY_IDS[1],
          ),
        ];
      },
    }),
    later({
      id: "p11-2-done",
      finish: true,
      button: () => "3-darsga o’tish",
      retry: { label: "Yana urinish", screenId: "p11-2-8", when: (ctx) => !lesson2Passed(ctx) },
      // The first message depends on the two new questions (no claim the student hasn't just shown).
      items: (ctx) => [
        lesson2Passed(ctx)
          ? { kind: "msg", tone: "good", text: "✓ Tabriklayman! Formulani 3 xil savolda ishlatdingiz: odat, tasvirlash va fikr." }
          : { kind: "msg", text: "Formulani o’rgandingiz. Hali to’liq chiqmadi, bu normal holat: yana bir marta urinib ko’ring yoki 6-darsda mashq qilamiz." },
        ...msgs(`Formulani daftaringizga yozing: ${FORMULA.join(" → ")}.`, "Keyingi darsda javobingizni A2 dan yuqori qiladigan 3 ta tuzilmani o’rganamiz."),
      ],
    }),
  ],
};

