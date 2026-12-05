import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LESSON_FLOWS, getLessonFlow, type IntroExam, type Item, type LessonContext } from "./index";
import { PART12_MAP, mapStates, previousLesson } from "./map";
import {
  FULL_TASKS,
  LESSON4_TASK_ID,
  LESSON6_TASK_IDS,
  PAIRS,
  PART12_RULES,
  PART12_STEPS,
  decodeFull,
  encodeFull,
  finalPassed,
  fullHints,
  followOpenings,
  part12Open,
  skipsPart12Intro,
  type FullResult,
} from "./part1-2-pieces";
import { lesson6Passed } from "./part1-2-lesson-6";
import { clearLessonRetryResults, isProgressStep, parseResume } from "@/domain/lessons/progress";

const ctx = (answers: Record<string, string> = {}, extra: Partial<LessonContext> = {}): LessonContext => ({
  intro: { exam: { kind: "days", days: 7, minutesPerDay: 10 } },
  details: {},
  extras: {},
  roundPeeks: {},
  answers,
  mistakes: {},
  ...extra,
});

const STEPS = ["part-1-2-lesson-4", "part-1-2-lesson-5", "part-1-2-lesson-6"];
const flow = (step: string) => getLessonFlow(step)!;
const screen = (step: string, id: string) => flow(step).screens.find((s) => s.id === id)!;
const shown = (step: string, id: string, c: LessonContext = ctx()) => JSON.stringify(screen(step, id).items(c));
const msgsOf = (items: Item[]) => items.flatMap((i) => (i.kind === "msg" ? [i] : []));
const piecesOf = (step: string) => flow(step).screens.flatMap((sc) => sc.items(ctx())).flatMap((i) => (i.kind === "p12" ? [i] : []));

/*
 * The spec's Uzbek (and English) text for lessons 4–6, screen by screen, copied from "CEFRO Part 1.2 lessons: all
 * screens" (docs/lessons/part1-2-screens.html on the spec branch). Each line must appear exactly in its screen.
 */
const SPEC: Record<string, Record<string, string[]>> = {
  "part-1-2-lesson-4": {
    "p12-4-1": [
      "Endi hammasini birlashtiramiz: imtihondagidek 3 ta savol ketma-ket.",
      "rasm savoli (4-savol) — 10 soniya tayyorlanish, 45 soniya gapirish",
      "qo’shimcha savollar (5, 6) — 5 + 30 soniya",
      "Har bir savol ovoz bilan o’qiladi. Tayyorlanish vaqtida savol turini taniysiz va qolipni tanlaysiz.",
    ],
    "p12-4-done": [
      "✓ Tabriklayman! Birinchi to’liq Part 1.2 javobingiz tayyor.",
      "Keyingi darsda imtihon kuni qoidalari, undan keyin esa har xil rasmlarda mashq. Ozgina tanaffus qilib, miyangizga dam bering: keyin davom etish osonroq bo’ladi.",
    ],
  },
  "part-1-2-lesson-5": {
    "p12-5-1": ["Imtihon kuni hamma narsa rejadagidek ketmasligi mumkin. Part 1.2 da har qanday holatda nima qilishni hozir o’rgatib o’taman:"],
    "p12-5-done": ["✓ Endi har qanday holatda nima qilishni bilasiz. Oxirgi qadam: mashq va yakuniy sinov."],
  },
  "part-1-2-lesson-6": {
    "p12-6-1": [
      "Endi skelet va qoliplarni har xil rasmlarda sinaymiz. Har birida imtihondagidek: 3 ta savol, ketma-ket.",
      "1 · Oson — healthy vs fast food",
      "2 · O’rtacha — online vs classroom learning",
      "3 · Yakuniy sinov — reading vs watching TV",
      "Har safar yordam kamayib boradi. Oxirgi mavzu — yakuniy sinov: xuddi imtihondagidek, deyarli yordamsiz.",
    ],
    "p12-6-yakuniy": [
      "Endi yakuniy sinov. Yordam deyarli yo’q: so’zlar ham, savol turi ham ko’rsatilmaydi. Skeletga qarash mumkin, lekin imtihonda bunday tugma bo’lmaydi, shuning uchun qaramaslikka harakat qiling.",
    ],
    "p12-6-done": ["Endi sizda rasm skeleti, uchta javob qolipi va imtihon kuni qoidalari bor."],
  },
};

/** Text the lesson 4–6 pieces draw themselves (Part12Pieces.tsx), from the spec. */
const PIECE_TEXT = [
  "Boshlash",
  "Rasm savoli (4)",
  "Qo’shimcha savol (5)",
  "Qo’shimcha savol (6)",
  "0:15 → Ikkinchi rasm",
  "0:30 → Farq",
  "0:20 → Tugating",
  "Skeletni ko’rish",
  "So’zlar",
  "Mana javobingiz:",
  "Ikkala rasm",
  "Skelet",
  "To’g’ri qolip",
  "Birinchi gapda javob",
  "Hammasi",
  "Yaxshiroq so’zlar: {r.pic.words} ta · Skeletga qaradingiz: {r.peeks} marta",
  "Bu tekshiruv javobingiz tuzilishini ko’radi. Grammatika va lug’atingizni baholamaydi.",
  "Yozuvimni tinglash",
  "Qayta urinish",
  "Mana natijangiz, 4-darsdagi birinchi to’liq javobingiz bilan yonma-yon:",
  "4-dars",
  "Yakuniy sinov",
  "Ikkala rasm (rasm savoli)",
  "To’g’ri qolip (qo’shimcha savollar)",
  "Yaxshiroq so’zlar",
  "Vaqtdan foydalanish",
  "Skeletga qaradingiz",
  "Ikkinchi rasmga o’z vaqtida o’tdingiz",
  "Farq aytildi",
  "Imtihonda bu tugma bo’lmaydi. Keyingi safar qaramasdan urinib ko’ring.",
  "Keyinroq davom etaman",
  "Misolni tinglash",
  "Mashq: gapni ayting",
  "Yopish",
];

/** Lesson 5.1, row by row: Holat · Nima qilasiz · Oqibati (null for “—”). */
const RULE_ROWS: Array<[string, string, string | null]> = [
  ["Rasm savoli: 0:15 va hali birinchi rasmdasiz", "Gapingizni tugating: “In contrast, the second picture shows…”", "Faqat bitta rasm → to’liq bo’lmagan javob"],
  ["Rasm savoli: 0:30 va farq hali aytilmagan", "Darhol: “The most striking difference is that…”", null],
  ["Qo’shimcha savol: 0:20 va hali gapiryapsiz", "Oxirgi gapingizni ayting, “For instance” ni tashlab keting", null],
  [
    "Qo’shimcha savolda vaqt gap o’rtasida tugadi",
    "Xavotir olmang: birinchi gapingiz savolga javob bo’lsa (masalan, “I believe the main reason is that trains are cheaper”), javob hisoblanadi. Shuning uchun javobni doim birinchi gapda ayting.",
    "Uch savoldan biriga umuman javob berilmasa: 5 balldan maksimal 3 ball",
  ],
  ["Rasmda nima borligini aniq bilmaysiz", "Ishonchingiz komil narsani ayting va “appear to be” / “seem to be” ishlating", null],
  ["Savol turini taniy olmadingiz", "Sabab qolipini ishlating: “I believe the main reason is that…”", null],
  ["Savolni to’liq tushunmadingiz", "Tushungan qismingizga javob bering; jim turmang", "Jimlik = javob yo’q"],
  [
    "Yodlagan gaplar esga kelmasa",
    "Ularni so’zma-so’z eslashga urinmang: mazmunini o’z so’zlaringiz bilan ayting. Masalan: “The first picture shows… The second picture shows… The main difference is…”",
    "Uzoq jimlik → ravonlik pasayadi",
  ],
  ["Grammatik xato qildingiz", "Davom eting, qayta-qayta tuzatmang", "Ko’p tuzatish → ravonlik pasayadi, vaqt ketadi"],
  ["Tayyorlanish soniyalari", "Yozish mumkin emas. Rasm savoli: har rasmdan bitta asosiy narsa tanlang. Qo’shimcha savollar: savol turini aniqlang", null],
  ["Erta tugatdingiz", "“For instance, …” bilan bitta misol qo’shing", null],
];

const full = (over: { pic?: Partial<FullResult["pic"]>; f5?: Partial<FullResult["f5"]>; f6?: Partial<FullResult["f6"]>; peeks?: number } = {}): FullResult => ({
  pic: { both: true, skeleton: true, words: 3, seconds: 43, onTime: true, difference: true, ...over.pic },
  f5: { pattern: true, first: true, seconds: 28, ...over.f5 },
  f6: { pattern: true, first: true, seconds: 29, ...over.f6 },
  peeks: over.peeks ?? 0,
});
const finished4 = (r: FullResult) => ({ finished: { "part-1-2-lesson-4": { [LESSON4_TASK_ID]: encodeFull(r) } } });

describe("Part 1.2 lessons 4–6 and the map (E2)", () => {
  it("are registered after lesson 3, in order, and lead into each other", () => {
    const steps = LESSON_FLOWS.map((f) => f.step);
    expect(steps.slice(0, 8)).toEqual(["intro", "part-1-2-lesson-0", "part-1-2-lesson-1", "part-1-2-lesson-2", "part-1-2-lesson-3", ...STEPS]);
    expect(STEPS.map((s) => flow(s).title)).toEqual(["Part 1.2 · 4-dars", "Part 1.2 · 5-dars", "Part 1.2 · 6-dars"]);
    expect(STEPS.map((s) => flow(s).number)).toEqual([4, 5, 6]);
    expect(flow("part-1-2-lesson-3").next).toEqual({ href: "/learn/part-1-2-lesson-4", small: { label: "Keyinroq davom etaman", href: "/dashboard" } });
    expect(STEPS.map((s) => flow(s).next)).toEqual([
      { href: "/learn/part-1-2-lesson-5", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
      { href: "/learn/part-1-2-lesson-6", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
      { href: "/learn/part-1-2-lesson-7", small: { label: "To’liq baho olish: Part 1 mock", href: "/practice/mock" } },
    ]);
    expect(PART12_STEPS).toEqual(["part-1-2-lesson-0", "part-1-2-lesson-1", "part-1-2-lesson-2", "part-1-2-lesson-3", ...STEPS, "part-1-2-lesson-7"]);
    for (const step of PART12_STEPS) expect(isProgressStep(step)).toBe(true);
    expect(isProgressStep("part-1-2-lesson-7")).toBe(true);
    expect(isProgressStep("part-1-2-lesson-8")).toBe(false);
  });

  it("has the spec's screens in order, with the spec's buttons", () => {
    const ids = (s: string) => flow(s).screens.map((sc) => sc.id);
    expect(ids("part-1-2-lesson-4")).toEqual(["p12-4-1", "p12-4-done"]);
    expect(ids("part-1-2-lesson-5")).toEqual(["p12-5-1", "p12-5-done"]);
    expect(ids("part-1-2-lesson-6")).toEqual(["p12-6-1", "p12-6-oson", "p12-6-ortacha", "p12-6-yakuniy", "p12-6-done"]);
    const buttons = (s: string) => flow(s).screens.map((sc) => sc.button?.(ctx()) ?? null);
    expect(buttons("part-1-2-lesson-4")).toEqual(["Davom etish", "5-darsga o’tish"]);
    expect(buttons("part-1-2-lesson-5")).toEqual(["Hammasini o’qib chiqdim", "6-darsga o’tish"]);
    expect(buttons("part-1-2-lesson-6")).toEqual(["Birinchi mavzu", "Davom etish", "Davom etish", "Davom etish", "7-darsga o’tish"]);
    // Lesson 6: one card per task (“Mavzu 1/3” and a 3-segment progress bar).
    expect(flow("part-1-2-lesson-6").screens.map((sc) => sc.card ?? null)).toEqual([null, "oson", "ortacha", "yakuniy", null]);
    for (const s of STEPS) expect(flow(s).screens.filter((sc) => sc.finish).map((sc) => sc.id)).toEqual([flow(s).screens.at(-1)!.id]);
  });

  it("copies every spec line exactly into its screen (with the ’ apostrophe)", () => {
    for (const [step, screens] of Object.entries(SPEC)) {
      for (const [id, lines] of Object.entries(screens)) {
        const text = shown(step, id);
        for (const line of lines) expect(text, `${step} ${id}`).toContain(JSON.stringify(line).slice(1, -1));
      }
    }
    const all = STEPS.flatMap((s) => flow(s).screens.map((sc) => JSON.stringify(sc.items(ctx())))).join(" ");
    expect(all).not.toMatch(/[OoGg]['‘][a-z]/);
    expect(JSON.stringify(PART12_RULES)).not.toMatch(/[OoGg]['‘][a-z]/);
  });

  it("the pieces draw the spec's own words", () => {
    const source = readFileSync(join(process.cwd(), "src/features/lesson-flow/Part12Pieces.tsx"), "utf8");
    for (const text of PIECE_TEXT) expect(source, text).toContain(text);
  });

  it("lesson 5: the rule cards are the spec's table, row for row; the English words and examples come from the rows", () => {
    expect(PART12_RULES.map((r) => [r.title, r.fix, r.consequence])).toEqual(RULE_ROWS);
    for (const r of PART12_RULES) {
      // The words to say are the English in the row's own fix (never new English).
      if (r.words) expect(r.fix, r.id).toContain(r.words.replace(/ \/ /, "” / “"));
      if (r.example) expect(r.words, r.id).not.toBeNull();
    }
    expect(PART12_RULES.filter((r) => r.words).map((r) => r.id)).toEqual(["contrast", "difference", "cut", "unsure", "type", "forgot", "early"]);
    expect(screen("part-1-2-lesson-5", "p12-5-1").items(ctx()).some((i) => i.kind === "p12" && i.piece.type === "rules")).toBe(true);
  });

  it("lessons 4 and 6: the spec's pairs and questions, in the spec's order of help", () => {
    expect(Object.values(FULL_TASKS).map((t) => [t.pair, t.q5.text, t.q5.type, t.q6.text, t.q6.type])).toEqual([
      ["C", "Why do some people prefer shopping at a supermarket?", "sabab", "Which do you prefer: a supermarket or an open-air market?", "tanlash"],
      ["D", "Why do many people try to eat healthy food?", "sabab", "When did you last eat fast food?", "ozim"],
      ["E", "What are the advantages of online learning?", "sabab", "Do you prefer studying online or in a classroom?", "tanlash"],
      ["G", "What are the benefits of reading books?", "sabab", "Which do you prefer in your free time: reading or watching TV?", "tanlash"],
    ]);
    const tasks = (s: string) => piecesOf(s).flatMap((p) => (p.piece.type === "full-task" ? [[p.id, p.piece.task, p.piece.help, p.piece.note ?? null]] : []));
    expect(tasks("part-1-2-lesson-4")).toEqual([[LESSON4_TASK_ID, "c", "lesson4", null]]);
    expect(tasks("part-1-2-lesson-6")).toEqual([
      [LESSON6_TASK_IDS.easy, "d", "easy", "1/3 tayyor"],
      [LESSON6_TASK_IDS.normal, "e", "normal", "2/3 tayyor"],
      [LESSON6_TASK_IDS.final, "g", "final", null],
    ]);
    // Each task's pictures stay above it.
    expect(piecesOf("part-1-2-lesson-4").flatMap((p) => (p.piece.type === "pictures" ? [p.piece.pair] : []))).toEqual(["C"]);
    expect(piecesOf("part-1-2-lesson-6").flatMap((p) => (p.piece.type === "pictures" ? [p.piece.pair] : []))).toEqual(["D", "E", "G"]);
    // Every picture is on disk: the owner's photos (WebP) for C, D, E, G and B.
    for (const p of [...PAIRS.C, ...PAIRS.D, ...PAIRS.E, ...PAIRS.G, ...PAIRS.B]) {
      expect(p.src).toMatch(/\.webp$/);
      expect(readFileSync(join(process.cwd(), "public", p.src)).subarray(8, 12).toString("ascii")).toBe("WEBP");
    }
  });

  it("every task holds the black button back until it is done; no warm-ups; timers start on a tap (inside the task)", () => {
    for (const s of STEPS) {
      expect(flow(s).screens.some((sc) => sc.id.endsWith("-warmup"))).toBe(false);
      for (const p of piecesOf(s)) if (p.piece.type === "full-task") expect(p.id).not.toBe("");
    }
    const items = screen("part-1-2-lesson-4", "p12-4-1").items(ctx());
    expect(part12Open(items, ctx(), false)).toBe(true);
    expect(part12Open(items, ctx({ [LESSON4_TASK_ID]: encodeFull(full()) }), false)).toBe(false);
    const source = readFileSync(join(process.cwd(), "src/features/lesson-flow/Part12Pieces.tsx"), "utf8");
    expect(source).toContain('onClick={start} testId="p12-full-start"');
  });

  it("results are kept next to the lesson progress as short answers the server accepts (no new tables)", () => {
    const r = full({ pic: { both: false, words: 12, seconds: 45, onTime: false }, f6: { pattern: false, seconds: 30 }, peeks: 3 });
    expect(decodeFull(encodeFull(r))).toEqual(r);
    expect(encodeFull(full())).toBe("b1k1w3t43o1d1-q1a1t28-q1a1t29-p0");
    expect(encodeFull(full({ pic: { words: 99, seconds: 45 }, peeks: 999 })).length).toBeLessThanOrEqual(60);
    const answers = { [LESSON4_TASK_ID]: encodeFull(r), [LESSON6_TASK_IDS.final]: encodeFull(full()) };
    expect(parseResume({ index: 2, at: Date.now(), answers })?.answers).toEqual(answers);
    expect(decodeFull("nonsense")).toBeNull();
  });

  it("4.3 hints: one for every “!”, in the spec's words", () => {
    expect(fullHints(full(), FULL_TASKS.c)).toEqual([]);
    const all = fullHints(full({ pic: { both: false }, f5: { seconds: 30 }, f6: { pattern: false, seconds: 10 } }), FULL_TASKS.c);
    expect(all).toEqual([
      { title: "Vaqt tugadi", text: "Birinchi gapda savolga javob bering, keyin tushuntiring. Vaqt kam bo’lsa, “For instance” gapini tashlab keting." },
      { title: "Faqat bitta rasm", text: "Rasm savolida ikkala rasmni ham ayting: birinchisini to’liq, keyin “In contrast, the second picture shows…”" },
      { title: "Boshqa qolip kerak edi", text: "“Which do you prefer…?” — bu tanlash haqidagi savol: “If I had to choose, I would definitely go for…”" },
      { title: "Javob biroz qisqa", text: "Qolipdagi ikkinchi gapni ham ayting: “Another key reason is that…” yoki “Although…”" },
    ]);
    // The other question types get the same line with their own pattern.
    expect(fullHints(full({ f5: { pattern: false }, f6: { pattern: false } }), FULL_TASKS.d).map((h) => h.text)).toEqual([
      "“Why do many people…?” — bu sabab haqidagi savol: “I believe the main reason is that…”",
      "“When did you last…?” — bu o’zingiz haqingizdagi savol: “The last time I…”",
    ]);
    // “What are the advantages / benefits of…?” get the afzallik frame.
    const both = full({ f5: { pattern: false }, f6: { pattern: false } });
    expect(fullHints(both, FULL_TASKS.e).map((h) => h.text)).toEqual([
      "“What are the advantages of…?” — bu afzallik haqidagi savol: “One clear advantage is that…”",
      "“Do you prefer…?” — bu tanlash haqidagi savol: “If I had to choose, I would definitely go for…”",
    ]);
    expect(fullHints(both, FULL_TASKS.g).map((h) => h.text)).toEqual([
      "“What are the benefits of…?” — bu afzallik haqidagi savol: “One clear advantage is that…”",
      "“Which do you prefer…?” — bu tanlash haqidagi savol: “If I had to choose, I would definitely go for…”",
    ]);
    // The free check hears the afzallik frame (and still the sabab one) on those questions only.
    expect(followOpenings(FULL_TASKS.e.q5)).toEqual(["one clear advantage is", "the main reason is"]);
    expect(followOpenings(FULL_TASKS.g.q5)).toEqual(["one clear advantage is", "the main reason is"]);
    expect(followOpenings(FULL_TASKS.c.q5)).toEqual(["the main reason is"]);
  });

  it("honest milestones: lesson 6 says “better than lesson 4” only when every row is ✓ or improved", () => {
    const done = screen("part-1-2-lesson-6", "p12-6-done");
    const weak4 = full({ pic: { words: 1 }, f5: { first: false }, f6: { pattern: false }, peeks: 2 });
    const better = ctx({ [LESSON6_TASK_IDS.final]: encodeFull(full({ pic: { words: 2 }, peeks: 1 })) }, finished4(weak4));
    expect(lesson6Passed(better)).toBe(true);
    expect(msgsOf(done.items(better))[0]).toEqual({ kind: "msg", tone: "good", text: "✓ Tabriklayman! Part 1.2 darslari tugadi va natijangiz 4-darsdagidan yaxshiroq." });
    expect(done.retry!.when(better)).toBe(false);

    const worse = ctx({ [LESSON6_TASK_IDS.final]: encodeFull(full({ pic: { onTime: false } })) }, finished4(weak4));
    expect(msgsOf(done.items(worse))[0]).toEqual({ kind: "msg", text: "Part 1.2 darslari tugadi. Ba’zi joylar hali qiyin: “!” belgili joylarni yana bir marta mashq qilib ko’ring." });
    expect(done.retry).toMatchObject({ label: "Yana urinish", screenId: "p12-6-yakuniy" });
    expect(done.retry!.when(worse)).toBe(true);

    // Without lesson 4 (1-day plan) nothing is said about lesson 4, and every row must be ✓.
    expect(finalPassed(full({ peeks: 1 }), null)).toBe(false);
    const alone = ctx({ [LESSON6_TASK_IDS.final]: encodeFull(full()) });
    expect(msgsOf(done.items(alone))[0]).toEqual({ kind: "msg", tone: "good", text: "✓ Tabriklayman! Part 1.2 darslari tugadi." });
    expect(msgsOf(done.items(ctx()))[0]).not.toHaveProperty("tone");
    // Lesson 4's milestone only follows the finished task (its button waits for it).
    expect(msgsOf(screen("part-1-2-lesson-4", "p12-4-done").items(ctx()))[0]).toMatchObject({ tone: "good" });
  });

  it("a retry of the final test clears only the final test", () => {
    const results = { answers: { [LESSON6_TASK_IDS.easy]: "x", [LESSON6_TASK_IDS.final]: "y" }, roundPeeks: {}, practice: {} };
    expect(clearLessonRetryResults("part-1-2-lesson-6", "p12-6-yakuniy", results).answers).toEqual({ [LESSON6_TASK_IDS.easy]: "x" });
  });

  it("1-day plan: lesson 6 is only the final test, and lesson 0 is skipped (also for returning students)", () => {
    const tomorrow = ctx({}, { intro: { exam: { kind: "tomorrow" } } });
    const l6 = flow("part-1-2-lesson-6").screens;
    expect(l6.filter((sc) => !sc.skip?.(tomorrow)).map((sc) => sc.id)).toEqual(["p12-6-yakuniy", "p12-6-done"]);
    expect(l6.filter((sc) => !sc.skip?.(ctx())).map((sc) => sc.id)).toHaveLength(5);

    const days: IntroExam = { kind: "days", days: 7, minutesPerDay: 10 };
    expect(skipsPart12Intro(days, undefined)).toBe(false);
    expect(skipsPart12Intro({ kind: "today" }, undefined)).toBe(true);
    expect(skipsPart12Intro({ kind: "tomorrow" }, { done: {}, resume: {} })).toBe(true);
    expect(skipsPart12Intro(days, { done: { "part-1-2-lesson-2": 1 }, resume: {} })).toBe(true);
    expect(skipsPart12Intro(days, { done: {}, resume: { "part-1-2-lesson-1": {} } })).toBe(true);
    // Part 2 progress alone is not Part 1.2; a finished lesson 0 opens again (from the map).
    expect(skipsPart12Intro(days, { done: { "part-2-lesson-3a": 1 }, resume: {} })).toBe(false);
    expect(skipsPart12Intro({ kind: "today" }, { done: { "part-1-2-lesson-0": 1 }, resume: {} })).toBe(false);
  });

  it("the Part 1.2 map: lessons 0–7 in order, with lesson 0's roadmap names and times; ‹ opens the previous lesson", () => {
    expect(PART12_MAP.map((l) => [l.step, l.label, l.title, l.minutes])).toEqual([
      ["part-1-2-lesson-0", "0-dars", "Part 1.2 haqida", 1],
      ["part-1-2-lesson-1", "1-dars", "Ikki sir", 4],
      ["part-1-2-lesson-2", "2-dars", "Rasm skeleti", 14],
      ["part-1-2-lesson-3", "3-dars", "Uchta savol turi", 12],
      ["part-1-2-lesson-4", "4-dars", "To’liq 1.2", 5],
      ["part-1-2-lesson-5", "5-dars", "Imtihon kuni qoidalari", 2],
      ["part-1-2-lesson-6", "6-dars", "Mashq va yakuniy sinov", 12],
      ["part-1-2-lesson-7", "7-dars", "Yakuniy sinov", undefined],
    ]);
    expect(PART12_MAP.map((l) => l.step)).toEqual(LESSON_FLOWS.filter((f) => f.step.startsWith("part-1-2")).map((f) => f.step));
    expect(PART12_MAP.reduce((m, l) => m + (l.minutes ?? 0), 0)).toBe(50);
    expect(mapStates({ "part-1-2-lesson-0": 1, "part-1-2-lesson-1": 1 }, PART12_MAP).slice(0, 4)).toEqual(["done", "done", "current", "next"]);
    expect(previousLesson("part-1-2-lesson-0")).toBeNull();
    expect(PART12_MAP.slice(1).map((l) => previousLesson(l.step))).toEqual(PART12_MAP.slice(0, -1).map((l) => l.step));
    expect(previousLesson("part-2-lesson-1")).toBe("part-2-lesson-0");
  });
});
