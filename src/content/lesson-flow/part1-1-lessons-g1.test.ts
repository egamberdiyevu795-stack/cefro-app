import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getLessonFlow, LESSON_FLOWS, type LessonContext } from "./index";
import { PART11_MAP, previousLesson } from "./map";
import {
  BUILD_ORDER,
  BUILD_SENTENCES,
  MISSING_SET_1,
  MISSING_SET_2,
  PART11_STEPS,
  STRUCTURES,
  decodeQuiz,
  decodeTake11,
  encodeQuiz,
  encodeTake11,
  firstTryRight,
  needsSecondSet,
  part11Open,
  plainOwn,
  recallPassed,
  recallText,
  skipsPart11Intro,
  strongCount,
  take11Passed,
  threeHeard,
} from "./part1-1-pieces";
import { PART11_G1_SPEC_TEXT } from "./part1-1-spec-text";
import { lesson2Passed } from "./part1-1-lesson-2";
import { clearLessonRetryResults, isProgressStep } from "@/domain/lessons/progress";

const ctx = (answers: Record<string, string> = {}, mistakes: Record<string, number> = {}): LessonContext => ({
  intro: { exam: { kind: "days", days: 7, minutesPerDay: 10 } },
  details: {},
  extras: {},
  roundPeeks: {},
  answers,
  mistakes,
});

const flow = (step: string) => getLessonFlow(step)!;
// v2 (28 Dec): the free AI test (part-1-1-lesson-7) now comes after lesson 2 in PART11_STEPS; these are lessons 0–3 by name.
const G1_STEPS = ["part-1-1-lesson-0", "part-1-1-lesson-1", "part-1-1-lesson-2", "part-1-1-lesson-3"];
const LESSONS = G1_STEPS.map(flow);

/** Everything a student can read in lessons 0–3: every screen under several answers, buttons, and the piece data. */
function everything(): string {
  const variants: LessonContext[] = [
    ctx(),
    ctx({ "p11-1-answered": "sherbek", "p11-1-closer": "b" }),
    ctx({ "p11-1-answered": "dilnoza", "p11-1-closer": "a" }),
    ctx({ "p11-3-r3": "peek-0" }),
    ctx({}, { "p11-3-1-spot": 1, "p11-3-2-spot": 1, "p11-3-3-spot": 1 }),
    ctx({ "p11-2-say": encodeTake11({ seconds: 24, first: true, strong: 2, three: true, heard: true }) }),
    ctx({ "p11-2-say": encodeTake11({ seconds: 24, first: false, strong: 0, three: false, heard: false }) }),
  ];
  const out: unknown[] = [];
  for (const f of LESSONS) {
    for (const s of f.screens) {
      for (const c of variants) {
        out.push(s.items(c));
        out.push(typeof s.button === "function" ? s.button(c) : s.button);
        if (s.retry) out.push(s.retry.label);
      }
    }
    out.push(f.title, f.next);
  }
  out.push(STRUCTURES, MISSING_SET_1, MISSING_SET_2, BUILD_SENTENCES);
  return JSON.stringify(out);
}

describe("Part 1.1 lessons 0–3: registration", () => {
  it("has the four lessons with their titles, numbers and next links", () => {
    expect(LESSONS.map((f) => f.step)).toEqual(G1_STEPS);
    expect(LESSONS.map((f) => f.title)).toEqual(["Part 1.1 · 0-dars", "Part 1.1 · 1-dars", "Part 1.1 · 2-dars", "Part 1.1 · 4-dars"]);
    expect(LESSONS.map((f) => f.number)).toEqual([0, 1, 2, 3]);
    expect(LESSONS[0].next.href).toBe("/learn/part-1-1-lesson-1");
    expect(LESSONS[1].next).toMatchObject({ href: "/learn/part-1-1-lesson-2", small: { href: "/dashboard" } });
    expect(LESSONS[2].next).toMatchObject({ href: "/learn/part-1-1-lesson-7", small: { href: "/dashboard" } });
    expect(LESSONS[3].next).toMatchObject({ href: "/learn/part-1-1-lesson-4a", small: { href: "/dashboard" } });
    for (const f of LESSONS) expect(LESSON_FLOWS.includes(f)).toBe(true);
  });
  it("is progress-tracked and has unique screen ids", () => {
    for (const s of PART11_STEPS) expect(isProgressStep(s)).toBe(true);
    expect(PART11_STEPS).toHaveLength(9);
    for (const f of LESSONS) {
      const ids = f.screens.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(f.screens.filter((s) => s.finish).length).toBeLessThanOrEqual(1);
    }
  });
  it("map lists lessons 0–7 in order with the roadmap's names and times", () => {
    expect(PART11_MAP.map((l) => [l.label, l.title, l.minutes])).toEqual([
      ["0-dars", "Part 1.1 haqida", 1],
      ["1-dars", "Ikki sir", 3],
      ["2-dars", "Javob formulasi", 6],
      ["3-dars", "Bepul AI sinov", undefined],
      ["4-dars", "5 ta kuchli tuzilma", 7],
      ["5-dars", "Uy, shahar, ustoz", 8],
      ["5-dars", "Kundalik hayot, ovqat", 7],
      ["6-dars", "Imtihon kuni qoidalari", 2],
      ["7-dars", "Mashq va yakuniy sinov", 8],
    ]);
    expect(previousLesson("part-1-1-lesson-0")).toBeNull();
    expect(previousLesson("part-1-1-lesson-7")).toBe("part-1-1-lesson-2");
    expect(previousLesson("part-1-1-lesson-3")).toBe("part-1-1-lesson-7");
  });
});

describe("Part 1.1 lessons 0–3: spec text word for word", () => {
  // The lessons' items and data, plus the source of the pieces' own on-screen words (buttons, row labels, notes).
  const src = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
  const all = (everything() + src("src/features/lesson-flow/Part11Pieces.tsx") + src("src/content/lesson-flow/part1-1-pieces.ts")).replace(/\*\*/g, "");
  it.each(PART11_G1_SPEC_TEXT.map((t) => [t]))("shows %s", (text) => {
    const plain = text.replace(/\*\*/g, "");
    expect(all.includes(plain) || all.includes(JSON.stringify(plain).slice(1, -1))).toBe(true);
  });
  it("uses the typographic apostrophe in Uzbek words (o’, g’, ba’zi)", () => {
    expect(all).not.toMatch(/\b[ogOG]'(?!clock)[a-z]|[a-z]'(zi|lim)\b/);
  });
});

describe("Part 1.1 lessons 0–3: lesson 0 skip", () => {
  it("skips for 1-day plans and returning students, not before lesson 0 is done", () => {
    expect(skipsPart11Intro({ kind: "today" } as never, undefined)).toBe(true);
    expect(skipsPart11Intro({ kind: "tomorrow" } as never, undefined)).toBe(true);
    expect(skipsPart11Intro({ kind: "days", days: 7, minutesPerDay: 10 }, undefined)).toBe(false);
    expect(skipsPart11Intro({ kind: "days", days: 7, minutesPerDay: 10 }, { done: {}, resume: { "part-1-1-lesson-2": {} } })).toBe(true);
    expect(skipsPart11Intro({ kind: "today" } as never, { done: { "part-1-1-lesson-0": true }, resume: {} })).toBe(false);
  });
});

describe("Part 1.1 lessons 0–3: result codecs", () => {
  it("round-trips a take", () => {
    const t = { seconds: 24, first: true, strong: 2, three: false, heard: true };
    expect(encodeTake11(t)).toBe("t24-f1-s2-p0-h1");
    expect(decodeTake11(encodeTake11(t))).toEqual(t);
    expect(decodeTake11("junk")).toBeNull();
    // P1.1-U12: the peeks of the take ride along (and an older id without them still decodes).
    expect(encodeTake11({ ...t, peeks: 2 })).toMatch(/-k2$/);
    expect(decodeTake11(encodeTake11({ ...t, peeks: 2 }))).toEqual({ ...t, peeks: 2 });
    expect(decodeTake11(encodeTake11({ ...t, peeks: 0 }))).toEqual(t);
    expect(take11Passed(t)).toBe(false);
    expect(take11Passed({ ...t, three: true })).toBe(true);
    expect(take11Passed(null)).toBe(false);
  });
  it("round-trips the quiz", () => {
    expect(decodeQuiz(encodeQuiz(2))).toEqual({ set1: 2 });
    expect(decodeQuiz(encodeQuiz(1, 3))).toEqual({ set1: 1, set2: 3 });
    expect(decodeQuiz("x")).toBeNull();
  });
  it("encodes only short ids", () => {
    expect(encodeTake11({ seconds: 30, first: true, strong: 9, three: true, heard: true })).toMatch(/^[A-Za-z0-9_-]{1,60}$/);
  });
});

describe("Part 1.1 lessons 0–3: honest milestones", () => {
  it("lesson 2 passes only with the first-sentence and three-sentence rows both ticked", () => {
    const say = (first: boolean, three: boolean) => ctx({ "p11-2-say": encodeTake11({ seconds: 20, first, strong: 0, three, heard: true }) });
    expect(lesson2Passed(say(true, true))).toBe(true);
    expect(lesson2Passed(say(true, false))).toBe(false);
    expect(lesson2Passed(say(false, true))).toBe(false);
    expect(lesson2Passed(ctx())).toBe(false);
  });
  it("lesson 3 passes only if round 3 was never peeked", () => {
    expect(recallPassed(ctx({ "p11-3-r3": "peek-0" }))).toBe(true);
    expect(recallPassed(ctx({ "p11-3-r3": "peek-2" }))).toBe(false);
    expect(recallPassed(ctx())).toBe(false);
  });
  it("second set of spot items only when at most 2 of 5 were right at first try", () => {
    const m = (n: number) => Object.fromEntries(STRUCTURES.slice(0, n).map((s) => [`p11-3-${s.n}-spot`, 1]));
    expect(firstTryRight(ctx({}, m(0)))).toBe(5);
    expect(needsSecondSet(ctx({}, m(2)))).toBe(false);
    expect(needsSecondSet(ctx({}, m(3)))).toBe(true);
    expect(needsSecondSet(ctx({}, m(5)))).toBe(true);
  });
  it("retries clear only the result their milestone checks", () => {
    const r = { answers: { "p11-2-say": "a", "p11-2-quiz": "q1", "p11-3-r3": "peek-1", "p11-3-r2": "peek-0" }, roundPeeks: {}, practice: {} } as never;
    expect((clearLessonRetryResults("part-1-1-lesson-2", "p11-2-4b", r) as { answers: Record<string, string> }).answers).toEqual({ "p11-2-quiz": "q1", "p11-3-r3": "peek-1", "p11-3-r2": "peek-0" });
    expect((clearLessonRetryResults("part-1-1-lesson-3", "p11-3-r3", r) as { answers: Record<string, string> }).answers).toEqual({ "p11-2-say": "a", "p11-2-quiz": "q1", "p11-3-r2": "peek-0" });
  });
  it("a piece holds the black button until answered", () => {
    const items = flow("part-1-1-lesson-2").screens.find((s) => s.id === "p11-2-3")!.items(ctx());
    expect(part11Open(items, ctx(), false)).toBe(true);
    expect(part11Open(items, ctx({ "p11-2-quiz": "q1" }), false)).toBe(false);
    expect(part11Open(items, ctx(), true)).toBe(false);
  });
});

describe("Part 1.1 lessons 0–3: free checks and content data", () => {
  it("counts strong structures and the three-sentence share", () => {
    expect(strongCount("I have been living here for ten years because I love it")).toBeGreaterThanOrEqual(1);
    expect(strongCount("hello")).toBe(0);
    expect(threeHeard(BUILD_SENTENCES.join(" "), BUILD_SENTENCES)).toBe(true);
    expect(threeHeard(BUILD_SENTENCES[0], BUILD_SENTENCES)).toBe(false);
  });
  it("build order only uses the three sentences and the extra", () => {
    expect([...BUILD_ORDER].sort()).toEqual([0, 1, 2, 3]);
  });
  it("each structure has exactly one right spot option in both sets", () => {
    expect(STRUCTURES).toHaveLength(5);
    for (const s of STRUCTURES) {
      expect(s.spot.filter((o) => o.correct)).toHaveLength(1);
      expect(s.spot2.filter((o) => o.correct)).toHaveLength(1);
      expect(s.watch.length).toBeGreaterThan(0);
    }
  });
  it("builds the student's own sentences from their facts", () => {
    const facts = Object.fromEntries(STRUCTURES.flatMap((s) => s.fields.map((f) => [f.key, f.example])));
    for (const s of STRUCTURES) expect(plainOwn(s.n, facts)).not.toMatch(/\{\{/);
    expect(recallText(facts)).toContain("{{");
  });
});

describe("P1.1-U13: the checks do not repeat the model sentence", () => {
  it("no option of either set is a model example of the same structure, word for word", () => {
    for (const s of STRUCTURES) {
      const examples = s.examples.map((e) => e.toLowerCase());
      for (const o of [...s.spot, ...s.spot2]) expect(examples, `${s.n}: ${o.text}`).not.toContain(o.text.toLowerCase());
    }
  });
  it("the two sets use different sentences", () => {
    for (const s of STRUCTURES) {
      const first = new Set(s.spot.map((o) => o.text));
      for (const o of s.spot2) expect(first.has(o.text), `${s.n}: ${o.text}`).toBe(false);
    }
  });
});
