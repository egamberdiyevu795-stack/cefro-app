import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getLessonFlow, LESSON_FLOWS, type LessonContext } from "./index";
import { PART11_MAP } from "./map";
import { part11Question } from "@/content/speaking/part1/part1-1-bank";
import { PART11_THEME_ORDER } from "@/content/speaking/part1/part1-1-sets";
import { BANK } from "./part1-1-bank";
import {
  ANSWER_ORDER,
  ANSWER_PARTS,
  answerComplete,
  bankQuestion,
  builtSentences,
  decodeHidden,
  decodePicks,
  decodeResult,
  encodeHidden,
  encodePicks,
  encodeResult,
  firstLetters,
  hasPronoun,
  hiddenPassed,
  newAnswer,
  plainAnswer,
  prefill,
  pronoun,
  segments,
  slotInputs,
  slotText,
  strongPhrases,
  type MyAnswer,
} from "./part1-1-answers";
import {
  FINAL_AVOID,
  PART11_RULES,
  SET1_QUESTIONS,
  SET2_QUESTIONS,
  baselineOf,
  decodeSet,
  encodeSet,
  finalPassed,
  keyWords,
  lesson6Passed,
  questionText,
} from "./part1-1-practice";
import { beatsLesson2 } from "./part1-1-lesson-6";
import { newPlace } from "@/domain/lessons/lesson-4-halves";
import { part1Passed, part2Passed } from "./part1-1-lesson-4";
import { encodeTake11, part11Open, STRUCTURES } from "./part1-1-pieces";
import { PART11_G2_SPEC_TEXT } from "./part1-1-spec-text-g2";
import { clearLessonRetryResults, isProgressStep } from "@/domain/lessons/progress";

const ctx = (answers: Record<string, string> = {}, extra: Partial<LessonContext> = {}): LessonContext => ({
  intro: { exam: { kind: "days", days: 7, minutesPerDay: 10 } },
  details: {},
  extras: {},
  roundPeeks: {},
  answers,
  mistakes: {},
  ...extra,
});
const flow = (step: string) => getLessonFlow(step)!;
const G2 = ["part-1-1-lesson-4a", "part-1-1-lesson-5", "part-1-1-lesson-6"];
const L4B = "part-1-1-lesson-4b";
const ALL = [G2[0], L4B, G2[1], G2[2]];

const ok = (q: number, first = true, strong = true, peeks = 0) => encodeResult({ first, strong, peeks });
const hiddenId = (rs: Array<[boolean, boolean, number]>) => rs.map(([f, s, k]) => ok(0, f, s, k)).join("-");
const PASS5 = hiddenId([[true, true, 0], [true, true, 0], [true, true, 0], [true, true, 0], [true, true, 0]]);

describe("Part 1.1 lessons 4–6: registration and map", () => {
  it("registers lessons 4, 5 and 6 with their titles, numbers and next links", () => {
    expect(ALL.map((s) => flow(s).title)).toEqual(["Part 1.1 · 5-dars", "Part 1.1 · 5-dars", "Part 1.1 · 6-dars", "Part 1.1 · 7-dars"]);
    expect(ALL.map((s) => flow(s).number)).toEqual([4, 4, 5, 6]);
    expect(flow(G2[0]).next).toMatchObject({ href: `/learn/${L4B}`, small: { href: "/dashboard" } });
    expect(flow(L4B).next).toMatchObject({ href: "/learn/part-1-1-lesson-5", small: { href: "/dashboard" } });
    expect(flow(G2[1]).next).toMatchObject({ href: "/learn/part-1-1-lesson-6", small: { href: "/dashboard" } });
    // v2 (28 Dec): lesson 6 (7-dars) is the last; to Home until Umid names the button to Part 1.2.
    expect(flow(G2[2]).next).toMatchObject({ href: "/dashboard", small: { label: "To’liq baho olish: Part 1 mock" } });
    expect(flow(G2[2]).screens.at(-1)?.button?.(ctx())).toBe("Bosh sahifaga");
    expect(flow(G2[0]).cardLabel).toBe("Savol");
    expect(flow(G2[2]).cardLabel).toBe("Mavzu");
    for (const s of ALL) {
      expect(isProgressStep(s)).toBe(true);
      expect(LESSON_FLOWS.includes(flow(s))).toBe(true);
      const ids = flow(s).screens.map((sc) => sc.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(PART11_MAP.map((l) => l.step)).toEqual(["part-1-1-lesson-0", "part-1-1-lesson-1", "part-1-1-lesson-2", "part-1-1-lesson-7", "part-1-1-lesson-3", ...ALL]);
  });
  it("lesson 3's last button goes to lesson 4 (5-dars since v2)", () => {
    const last = flow("part-1-1-lesson-3").screens.at(-1)!;
    expect(last.button?.(ctx())).toBe("5-darsga o’tish");
    expect(flow("part-1-1-lesson-3").next.href).toBe("/learn/part-1-1-lesson-4a");
  });
  it("lesson 4 is two lessons of 14 and 12 screens; only the first question is said with its text visible", () => {
    const halves = [flow(G2[0]).screens, flow(L4B).screens];
    expect(halves.map((h) => h.length)).toEqual([14, 12]);
    expect(halves[0][0].button?.(ctx())).toBe("Birinchi savol");
    expect(halves.flat().filter((s) => s.id.endsWith("-r1")).map((s) => s.id)).toEqual(["p11-4-q1-r1"]);
    // Timed takes: one per say screen, five in each hidden round.
    expect(halves.map((h) => h.filter((s) => /-r[12]$/.test(s.id)).length + 5)).toEqual([11, 10]);
    const d1 = halves[0].at(-1)!;
    expect(d1).toMatchObject({ id: "p11-4-d1", finish: true, myAnswers: true });
    expect(d1.button?.(ctx())).toBe("2-qism");
    expect(halves[1].at(-1)).toMatchObject({ id: "p11-4-done", finish: true });
    // The header counts 5 questions in each half.
    for (const [i, part] of ANSWER_PARTS.entries()) {
      const cards = new Set(halves[i].filter((s) => s.card).map((s) => s.card));
      expect([...cards]).toEqual(part.map((q) => `q${q}`));
    }
  });
  it("every question screen of lesson 4 holds the black button until its piece is done", () => {
    const screens = [...flow(G2[0]).screens, ...flow(L4B).screens].filter((s) => /^p11-4-(q\d+-|h)/.test(s.id));
    expect(screens).toHaveLength(23);
    for (const s of screens) {
      const items = s.items(ctx());
      expect(part11Open(items, ctx(), false)).toBe(true);
      const ids = items.flatMap((i) => (i.kind === "p11" && i.id ? [i.id] : []));
      expect(ids).toHaveLength(1);
      expect(part11Open(items, ctx({ [ids[0]]: "done" }), false)).toBe(false);
    }
  });
  it("places kept before the split open on the same question in the new halves", () => {
    const at = (old: number) => {
      const { step, index } = newPlace(old);
      return flow(step).screens[index].id;
    };
    const old = ["p11-4-1", ...ANSWER_PARTS[0].flatMap((q) => ["b", "r1", "r2"].map((r) => `p11-4-q${q}-${r}`)), "p11-4-h1", "p11-4-d1", ...ANSWER_PARTS[1].flatMap((q) => ["b", "r1", "r2"].map((r) => `p11-4-q${q}-${r}`)), "p11-4-h2"];
    expect(old).toHaveLength(34);
    old.forEach((id, i) => {
      const want = id === "p11-4-d1" ? "p11-4-q5-b" : id === "p11-4-q1-r1" ? id : id.replace("-r1", "-r2");
      expect(at(i), id).toBe(want);
    });
  });
  it("lesson 6 skips the practice sets on a 1-day plan; the final test stays", () => {
    const one = ctx({}, { intro: { exam: { kind: "today" } } as LessonContext["intro"] });
    const skipped = flow(G2[2]).screens.filter((s) => s.skip?.(one)).map((s) => s.id);
    expect(skipped).toEqual(["p11-6-1", "p11-6-s1", "p11-6-s2"]);
    expect(flow(G2[2]).screens.filter((s) => s.skip?.(ctx()))).toHaveLength(0);
  });
});

describe("Part 1.1 lessons 4–6: spec text word for word", () => {
  const src = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
  const shown = JSON.stringify([
    ALL.map((s) => flow(s).screens.flatMap((sc) => [sc.items(ctx()), sc.items(ctx({ "p11-4-h1": PASS5, "p11-4-h2": PASS5 })), sc.button?.(ctx()), sc.retry?.label])),
    flow("part-1-1-lesson-3").screens.map((s) => s.button?.(ctx())),
    [...flow(G2[0]).screens, ...flow(L4B).screens].map((s) => s.items(ctx({ "p11-4-h1": "x", "p11-4-h2": "x" }))),
    flow(G2[2]).screens.map((s) => s.items(ctx({ "p11-2-base": encodeTake11({ seconds: 14, first: true, strong: 0, three: false, heard: true }), "p11-6-final": encodeSet([{ first: true, strong: 2, peeks: 0, seconds: 26 }, { first: true, strong: 1, peeks: 0, seconds: 24 }, { first: true, strong: 2, peeks: 0, seconds: 27 }]) }))),
    BANK,
    PART11_RULES,
    // "Bosh sahifaga" now ends lesson 7 (its self-check ending); lesson 6's last button leads to lesson 7.
    flow("part-1-1-lesson-7").screens.map((sc) => sc.button?.(ctx())),
    flow(G2[2]).next,
    flow(L4B).next,
  ]);
  const all = (shown + src("src/features/lesson-flow/Part11Answers.tsx") + src("src/content/lesson-flow/part1-1-practice.ts") + src("src/features/lesson-flow/LessonPlayer.tsx") + src("src/features/lesson-flow/Part12Pieces.tsx")).replace(/\*\*/g, "");
  it.each(PART11_G2_SPEC_TEXT.map((t) => [t]))("shows %s", (text) => {
    const plain = text.replace(/\*\*/g, "");
    expect(all.includes(plain) || all.includes(JSON.stringify(plain).slice(1, -1))).toBe(true);
  });
  it("uses the typographic apostrophe in Uzbek words", () => {
    const uz = shown + src("src/features/lesson-flow/Part11Answers.tsx");
    expect(uz).not.toMatch(/\b[ogOG]'(?!clock)[a-z]|[a-z]'(zi|lim)\b/);
  });
});

describe("Part 1.1 lesson 4: the sentence bank", () => {
  it("has the 10 questions of the app's bank, word for word, 3 parts × 3 sentences", () => {
    expect(BANK.map((q) => q.n).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect([...ANSWER_ORDER].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(ANSWER_PARTS).toEqual([[1, 2, 3, 4, 8], [5, 6, 7, 10, 9]]);
    for (const q of BANK) {
      expect(q.text).toBe(part11Question(q.n)!.text);
      expect(q.parts).toHaveLength(3);
      for (const p of q.parts) expect(p).toHaveLength(3);
      expect(q.key.length).toBeGreaterThan(0);
      expect(q.need).not.toBe("");
    }
  });
  it("marks a strong structure in every part and every slot is balanced", () => {
    for (const q of BANK) {
      for (const [i, p] of q.parts.entries()) {
        const bold = p.flatMap((s) => segments(s).filter((x) => x.kind === "bold"));
        expect(bold.length, `${q.n}/${i}`).toBeGreaterThan(0);
        for (const s of p) expect(s.split("**").length % 2).toBe(1);
        for (const s of p) expect((s.match(/\{/g) ?? []).length).toBe((s.match(/\}/g) ?? []).length);
      }
    }
  });
  it("builds the answer: first sentences preselected, inputs only for the chosen sentences", () => {
    const q = bankQuestion(1);
    const a = newAnswer();
    expect(slotInputs(q, a).map((s) => s.key)).toEqual(["flat", "tashkent", "ten", "not very big", "it is close to my school"]);
    expect(answerComplete(q, a)).toBe(false);
    const filled: MyAnswer = { ...a, slots: { flat: "flat", tashkent: "Bukhara", ten: "five", "not very big": "quite small", "it is close to my school": "it is near" } };
    expect(answerComplete(q, { ...a, slots: { flat: "flat", tashkent: "Bukhara", ten: "five" } })).toBe(false);
    expect(answerComplete(q, filled)).toBe(true);
    expect(plainAnswer(q, filled)).toContain("I live in a flat in Bukhara, and I have been living there for five years.");
    const swapped: MyAnswer = { ...filled, picks: [2, 0, 0] };
    expect(slotInputs(q, swapped).map((s) => s.key)).toEqual(["flat", "tashkent", "seven", "not very big", "it is close to my school"]);
    expect(builtSentences(q, filled)[0].some((s) => s.kind === "mine" && s.text === "Bukhara")).toBe(true);
  });
  it("lesson 3's facts fill the matching inputs", () => {
    const facts = { city1: "Bukhara", years: "five", before: "play chess", now: "run" };
    const a = prefill(bankQuestion(1), newAnswer(), facts);
    expect(a.slots).toMatchObject({ tashkent: "Bukhara", ten: "five" });
    const five = prefill(bankQuestion(5), { ...newAnswer(), picks: [0, 0, 0] }, facts);
    expect(five.slots["read books"]).toBe("run");
    expect(prefill(bankQuestion(1), { ...newAnswer(), slots: { tashkent: "Khiva" } }, facts).slots.tashkent).toBe("Khiva");
  });
  it("question 8 follows a he / she choice", () => {
    const q = bankQuestion(8);
    const a: MyAnswer = { ...newAnswer(), picks: [2, 0, 0] };
    expect(hasPronoun(q, a)).toBe(true);
    expect(slotInputs(q, a).some((s) => ["she", "her"].includes(s.key))).toBe(false);
    expect(pronoun("She", true)).toBe("He");
    expect(pronoun("her", true)).toBe("him");
    expect(pronoun("she", false)).toBe("she");
    expect(plainAnswer(q, { ...a, he: true })).toContain("he taught me");
  });
  it("round 2 shows only the first letters of the strong structures", () => {
    expect(firstLetters("I have been living there for")).toBe("I… h… b… l… t… f…");
    const phrases = strongPhrases(bankQuestion(1), newAnswer());
    expect(phrases).toContain("i have been living there for");
    expect(phrases.every((p) => p.split(" ").length >= 2)).toBe(true);
  });
  it("keeps only digits and codes for the progress: never the student's words", () => {
    expect(encodePicks([0, 2, 1])).toBe("p021");
    expect(decodePicks("p021")).toEqual([0, 2, 1]);
    expect(decodePicks("p031")).toBeNull();
    expect(encodeResult({ first: true, strong: false, peeks: 2 })).toBe("f1s0k2");
    expect(decodeResult("f1s0k2")).toEqual({ first: true, strong: false, peeks: 2 });
    for (const id of [encodePicks([1, 1, 1]), PASS5, encodeSet([{ first: true, strong: 5, peeks: 9, seconds: 30 }, { first: false, strong: 0, peeks: 0, seconds: 0 }, { first: true, strong: 1, peeks: 1, seconds: 14 }])]) {
      expect(id).toMatch(/^[A-Za-z0-9_-]{1,60}$/);
    }
  });
  it("hidden rounds pass only with every row ✓ ✓ and no peek", () => {
    expect(decodeHidden(PASS5)).toHaveLength(5);
    expect(encodeHidden(decodeHidden(PASS5)!)).toBe(PASS5);
    expect(hiddenPassed(PASS5)).toBe(true);
    expect(hiddenPassed(hiddenId([[true, true, 0], [true, true, 0], [true, true, 0], [true, true, 0], [true, true, 1]]))).toBe(false);
    expect(hiddenPassed(hiddenId([[true, true, 0], [false, true, 0], [true, true, 0], [true, true, 0], [true, true, 0]]))).toBe(false);
    expect(hiddenPassed(hiddenId([[true, true, 0], [true, false, 0], [true, true, 0], [true, true, 0], [true, true, 0]]))).toBe(false);
    expect(hiddenPassed(undefined)).toBe(false);
    expect(part1Passed(ctx({ "p11-4-h1": PASS5 }))).toBe(true);
    expect(part2Passed(ctx({ "p11-4-h1": PASS5 }))).toBe(false);
  });
  it("the end-of-part messages tell the truth", () => {
    const d1 = flow(G2[0]).screens.find((s) => s.id === "p11-4-d1")!;
    const text = (c: LessonContext) => JSON.stringify(d1.items(c));
    expect(text(ctx({ "p11-4-h1": PASS5 }))).toContain("✓ 1-qism tayyor!");
    expect(text(ctx())).not.toContain("✓");
    expect(d1.retry?.when(ctx())).toBe(true);
    expect(d1.retry?.when(ctx({ "p11-4-h1": PASS5 }))).toBe(false);
  });
  it("a hidden-round retry clears only that part's result; the final test retry clears its answer", () => {
    const r = { answers: { "p11-4-h1": "a", "p11-4-h2": "b", "p11-6-s1": "c", "p11-6-final": "d" }, roundPeeks: {}, practice: {} } as never;
    const answers = (id: string, step = "part-1-1-lesson-4b") => (clearLessonRetryResults(step, id, r) as { answers: Record<string, string> }).answers;
    expect(answers("p11-4-h1")).toEqual({ "p11-4-h2": "b", "p11-6-s1": "c", "p11-6-final": "d" });
    expect(answers("p11-4-h2")).toEqual({ "p11-4-h1": "a", "p11-6-s1": "c", "p11-6-final": "d" });
    expect(answers("p11-6-final", "part-1-1-lesson-6")).toEqual({ "p11-4-h1": "a", "p11-4-h2": "b", "p11-6-s1": "c" });
  });
});

describe("Part 1.1 lesson 5: the exam-day rules", () => {
  it("has the eight rules of the spec's table, with an exact English phrase where it gives one", () => {
    expect(PART11_RULES).toHaveLength(8);
    expect(new Set(PART11_RULES.map((r) => r.id)).size).toBe(8);
    expect(PART11_RULES.map((r) => r.words)).toEqual(["I used to…, but now…", "What I like most about my hometown is…", null, "Well, to be honest, I…", null, null, null, "For example, …"]);
    expect(PART11_RULES.filter((r) => r.consequence).map((r) => r.consequence)).toEqual([
      "Savolga mos kelmaydigan yodlangan javob = savolga javob yo’q",
      "Jimlik = javob yo’q",
      "Ko’p tuzatish → vaqt ketadi",
    ]);
    expect(PART11_RULES.find((r) => r.question)?.question).toBe("What do you like about your hometown?");
  });
  it("lesson 5's rules screen offers the cheat sheet", () => {
    const s = flow(G2[1]).screens[0];
    expect(s.cheatSheet).toBe(true);
    expect(s.button?.(ctx())).toBe("Hammasini o’qib chiqdim");
    expect(flow(G2[1]).screens.at(-1)!.finish).toBe(true);
  });
});

describe("Part 1.1 lesson 6: sets and the final test", () => {
  it("set 1 uses the student's own answers, set 2 has two new questions, each set has one question per theme", () => {
    expect(SET1_QUESTIONS.every((n) => ANSWER_ORDER.includes(n))).toBe(true);
    expect(SET2_QUESTIONS.filter((n) => ANSWER_ORDER.includes(n))).toEqual([7]);
    for (const set of [SET1_QUESTIONS, SET2_QUESTIONS]) expect(set.map((n) => part11Question(n)!.theme)).toEqual([...PART11_THEME_ORDER]);
    expect(questionText(20)).toBe("Tell me about your neighbourhood.");
    expect(questionText(19)).toBe("What is your favourite season?");
    expect([...FINAL_AVOID].sort((a, b) => a - b)).toEqual([4, 6, 7, 9, 19, 20]);
  });
  it("listens for the question's key words in the first 5 seconds", () => {
    expect(keyWords(20)).toEqual(["neighbourhood"]);
    expect(keyWords(19)).toEqual(["favourite", "season"]);
    expect(keyWords(4)).toEqual(expect.arrayContaining(["from", "hometown"]));
    for (const n of [4, 6, 9, 20, 7, 19, 11, 30]) expect(keyWords(n).length).toBeGreaterThan(0);
  });
  it("round-trips a set and judges the final test honestly", () => {
    const good = [{ first: true, strong: 2, peeks: 0, seconds: 26 }, { first: true, strong: 0, peeks: 0, seconds: 24 }, { first: true, strong: 1, peeks: 1, seconds: 27 }];
    expect(decodeSet(encodeSet(good))).toEqual(good);
    expect(decodeSet("nope")).toBeNull();
    expect(finalPassed(good)).toBe(true);
    expect(finalPassed([good[0], { ...good[1], first: false }, good[2]])).toBe(false);
    expect(finalPassed(good.map((a) => ({ ...a, strong: 0 })))).toBe(false);
    expect(finalPassed(null)).toBe(false);
    expect(lesson6Passed(ctx({ "p11-6-final": encodeSet(good) }))).toBe(true);
    expect(lesson6Passed(ctx())).toBe(false);
  });
  it("P1.1-B4: an option's slot shows the student's words, else the example", () => {
    const seg = segments("I live in {Tashkent}.").find((x) => x.kind === "slot")!;
    const mine = { picks: [0, 0, 0], slots: { tashkent: "Chirchiq" } } as MyAnswer;
    expect(slotText(seg, mine)).toBe("Chirchiq");
    expect(slotText(seg, { picks: [0, 0, 0], slots: {} } as MyAnswer)).toBe("Tashkent");
  });
  it("says 'better than lesson 2' only when it is true", () => {
    const final = encodeSet([{ first: true, strong: 2, peeks: 0, seconds: 26 }, { first: true, strong: 1, peeks: 0, seconds: 24 }, { first: true, strong: 2, peeks: 0, seconds: 27 }]);
    const base = (strong: number, first = true) => encodeTake11({ seconds: 14, first, strong, three: false, heard: true });
    expect(beatsLesson2(ctx({ "p11-6-final": final, "p11-2-base": base(0) }))).toBe(true);
    expect(beatsLesson2(ctx({ "p11-6-final": final, "p11-2-base": base(5) }))).toBe(false);
    expect(beatsLesson2(ctx({ "p11-6-final": final }))).toBe(false);
    expect(baselineOf(ctx({ "p11-2-base": base(2) }))?.strong).toBe(2);
    // P1.1-B7: lesson 6 finds lesson 2's cold answer among the finished lessons kept in the browser.
    const kept = { finished: { "part-1-1-lesson-2": { "p11-2-base": base(1) } } };
    expect(baselineOf(ctx({}, kept))?.strong).toBe(1);
    expect(beatsLesson2(ctx({ "p11-6-final": final }, kept))).toBe(true);
    const done = flow(G2[2]).screens.find((s) => s.id === "p11-6-done")!;
    const text = (c: LessonContext) => JSON.stringify(done.items(c));
    expect(text(ctx({ "p11-6-final": final, "p11-2-base": base(0) }))).toContain("natijangiz 2-darsdagidan yaxshiroq");
    expect(text(ctx({ "p11-6-final": final }))).not.toContain("2-darsdagidan");
    expect(text(ctx({ "p11-6-final": final }))).toContain("✓ Tabriklayman! Part 1.1 darslari tugadi.");
    expect(text(ctx())).not.toContain("✓");
    expect(done.retry?.when(ctx())).toBe(true);
  });
  it("the result screen offers a grey retry to the final test", () => {
    const r = flow(G2[2]).screens.find((s) => s.id === "p11-6-result")!;
    expect(r.retry).toMatchObject({ label: "Qayta urinish", screenId: "p11-6-final" });
    expect(STRUCTURES).toHaveLength(5);
  });
});
