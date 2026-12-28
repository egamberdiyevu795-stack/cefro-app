import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getLessonFlow, type Item, type LessonContext } from "./index";
import {
  DRILL_QUESTIONS,
  KEYS_TO_PASS,
  LADDER_REPEATS,
  MODEL_A,
  PAIRS,
  PATTERNS,
  SKELETON_EXAMPLES,
  SKELETON_GAPS,
  SKELETON_UZ,
  checkFollow,
  decodeDrill,
  encodeDrill,
  hiddenWordSets,
  hideableWords,
  isHowOften,
  openingsFor,
  wordsOfSentence,
} from "./part1-2-pieces";
import { lesson7StateOf } from "./part1-2-lesson-7";
import { part12LessonsFinished } from "@/server/access/lesson7";
import { lesson7Line } from "@/features/result/lesson-cards";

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
const screen = (step: string, id: string) => flow(step).screens.find((s) => s.id === id)!;
const pieces = (step: string, c = ctx()) => flow(step).screens.flatMap((sc) => sc.items(c)).flatMap((i: Item) => (i.kind === "p12" ? [i] : []));
const L = (n: number) => `part-1-2-lesson-${n}`;

describe("Part 1.2 rework: the 3-step memorise ladder", () => {
  it("is 3 levels, once each (20 Dec; before: 3 times); lesson 2 and every pattern in lesson 3 use all three levels", () => {
    expect(LADDER_REPEATS).toBe(1);
    expect(pieces(L(2)).flatMap((i) => (i.piece.type === "rounds" ? [i.piece.rounds] : []))).toEqual([[1], [2], [3]]);
    expect(pieces(L(3)).flatMap((i) => (i.piece.type === "rounds" ? [i.piece.rounds] : []))).toEqual([[1, 2, 3], [1, 2, 3], [1, 2, 3]]);
  });

  it("level 2 hides about half of the skeleton words, never the details", () => {
    const marked = [MODEL_A, ...PATTERNS.map((p) => p.model)];
    for (const text of marked) {
      const candidates = hideableWords(text);
      expect(candidates.length).toBeGreaterThan(0);
      // Candidates are skeleton words only: none comes from a {{detail}} slot.
      const all = text.match(/[^.!?]+[.!?]+/g)!.flatMap((sentence) => wordsOfSentence(sentence));
      for (const index of candidates) expect(all[index].slot, `${all[index].word}`).toBe(false);
      for (let seed = 1; seed <= 25; seed++) {
        let x = seed;
        const random = () => ((x = (x * 16807) % 2147483647) / 2147483647);
        const sets = hiddenWordSets(candidates, 1, random);
        expect(sets).toHaveLength(1);
        expect(sets[0].size).toBe(Math.round(candidates.length / 2));
        const seen = new Set<number>();
        for (const set of sets) {
          expect(set.size).toBeGreaterThan(0);
          for (const w of set) {
            expect(candidates).toContain(w);
            expect(seen.has(w), "a word is hidden in two runs").toBe(false);
            seen.add(w);
          }
        }
      }
    }
  });
});

describe("Part 1.2 rework: tap tasks and examples", () => {
  it("1.2 asks to find the above-B1 items (tap-phrases), 2.1 the better words; both hold the button back", () => {
    const found = pieces(L(1)).find((i) => i.piece.type === "tap-phrases")!;
    expect(found.id).toBe("p12-1-found");
    const better = pieces(L(2)).find((i) => i.piece.type === "better-words-task")!;
    expect(better.id).toBe("p12-2-better");
    expect(screen(L(1), "p12-1-2").button?.(ctx())).toBe("Davom etish");
  });

  it("each structure is followed by 1–3 examples; lesson 2 uses pairs I and J, lesson 3 one extra example per pattern", () => {
    expect(SKELETON_EXAMPLES.map((e) => e.pair)).toEqual(["I", "J"]);
    const ex = (step: string) => pieces(step).flatMap((i) => (i.piece.type === "examples" ? [i.piece.examples.length] : []));
    expect(ex(L(2))).toEqual([2]);
    expect(ex(L(3))).toEqual([1, 1, 1]);
    for (const k of ["I", "J", "H"] as const) for (const p of PAIRS[k]) expect(readFileSync(join(process.cwd(), "public", p.src), "utf8")).toContain("<svg");
  });
});

describe("Part 1.2 rework: the folded O’zbekcha row", () => {
  it("is only on structure cards (gaps / model), never on memorise rounds or speaking tasks", () => {
    expect(SKELETON_UZ.length).toBeGreaterThan(0);
    expect(SKELETON_GAPS.length).toBeGreaterThan(0);
    const NO_UZ = ["rounds", "timed-read", "picture-task", "follow-up", "full-task", "drill", "type-quiz", "better-words-task", "tap-phrases", "peek"];
    for (let n = 0; n <= 7; n++)
      for (const i of pieces(L(n))) {
        if (NO_UZ.includes(i.piece.type)) expect(JSON.stringify(i.piece), `${L(n)} ${i.piece.type}`).not.toContain('"uz"');
      }
    // Some structure card does carry it.
    expect(pieces(L(2)).some((i) => i.piece.type === "gaps" && !!i.piece.uz)).toBe(true);
    expect(pieces(L(3)).some((i) => i.piece.type === "gaps" && !!i.piece.uz)).toBe(true);
    // And the components: FoldedUz is drawn by the structure cards only.
    const src = readFileSync(join(process.cwd(), "src/features/lesson-flow/Part12Pieces.tsx"), "utf8");
    const uses = [...src.matchAll(/<FoldedUz\b/g)].map((m) => src.lastIndexOf("\nfunction ", m.index!) + src.lastIndexOf("\nconst ", m.index!));
    expect(uses.length).toBeGreaterThan(0);
    for (const m of src.matchAll(/<FoldedUz\b/g)) {
      const owner = /(?:function|const)\s+(\w+)/g;
      let last = "";
      for (const o of src.slice(0, m.index).matchAll(owner)) last = o[1];
      expect(["GapsCard", "ModelCard"], `FoldedUz in ${last}`).toContain(last);
    }
  });
});

describe("Part 1.2 rework: pattern openings, including “How often”", () => {
  const heard = (words: string, at: Record<string, number>, q: string, type: "sabab" | "tanlash" | "ozim") => checkFollow(words, at, q, type);
  it("“How often…?” listens for a frequency phrase in the first sentence; “When did you last…?” for “The last time I”", () => {
    expect(isHowOften("How often do you go to the cinema?")).toBe(true);
    expect(isHowOften("When did you last travel by train?")).toBe(false);
    expect(openingsFor("How often do you visit your relatives?", "ozim")).toContain("twice");
    expect(openingsFor("When did you last travel by train?", "ozim")).toEqual(["the last time i"]);
    const q = "How often do you go to the cinema?";
    expect(heard("", { twice: 3 }, q, "ozim")).toEqual({ pattern: true, first: true });
    expect(heard("", { twice: 14 }, q, "ozim")).toEqual({ pattern: false, first: false });
    expect(heard("", {}, q, "ozim")).toEqual({ pattern: false, first: false });
    const w = "When did you last travel by train?";
    const said = "The last time I travelled by train was in May.";
    expect(heard(said, { "the last time i": 2 }, w, "ozim")).toEqual({ pattern: true, first: true });
    expect(heard(said, { "the last time i": 20 }, w, "ozim")).toEqual({ pattern: true, first: false });
    expect(heard("I like trains.", {}, w, "ozim")).toEqual({ pattern: false, first: false });
    expect(heard("I believe the main reason is that English is useful.", { "the main reason is": 2 }, "Why do many people learn English?", "sabab")).toEqual({ pattern: true, first: true });
  });
  it("the third pattern opens with both questions; each pattern has its own structures, glosses and O’zbekcha", () => {
    expect(PATTERNS[2].structures).toHaveLength(2);
    for (const p of PATTERNS) for (const st of p.structures) { expect(st.uz.length).toBeGreaterThan(0); expect(st.glosses.length).toBeGreaterThan(0); }
  });
});

describe("Part 1.2 rework: Tezkor savollar (lesson 6 drill)", () => {
  it("six quick questions, two of each type, results kept as a short answer", () => {
    expect(DRILL_QUESTIONS).toHaveLength(6);
    for (const t of ["sabab", "tanlash", "ozim"]) expect(DRILL_QUESTIONS.filter((q) => q.type === t)).toHaveLength(2);
    const rows = DRILL_QUESTIONS.map((_, i) => ({ pattern: i % 2 === 0, first: i % 3 === 0, seconds: 10 + i, peeks: 0 }));
    const code = encodeDrill(rows);
    expect(code).toMatch(/^[A-Za-z0-9_-]{1,60}$/);
    expect(decodeDrill(code)).toEqual(rows);
    expect(decodeDrill("nonsense")).toBeNull();
  });
  it("is its own screen between the topics and the final test, and is skipped on a 1-day plan", () => {
    const l6 = flow(L(6)).screens;
    const ids = l6.map((s) => s.id);
    expect(ids.indexOf("p12-6-drill")).toBe(ids.indexOf("p12-6-ortacha") + 1);
    expect(screen(L(6), "p12-6-drill").title).toBe("Tezkor savollar");
    expect(pieces(L(6)).some((i) => i.piece.type === "drill")).toBe(true);
    expect(screen(L(6), "p12-6-drill").skip?.(ctx({}, { intro: { exam: { kind: "tomorrow" } } }))).toBe(true);
    expect(screen(L(6), "p12-6-drill").skip?.(ctx())).toBeFalsy();
  });
});

describe("Part 1.2 rework: lesson 7 (one free AI-scored attempt)", () => {
  it("2.6's 5-of-6 key-phrase bar is what the lessons use", () => {
    expect(KEYS_TO_PASS).toBe(5);
  });
  it("needs lessons 1–6 finished", () => {
    const done = (ns: number[]) => ({ done: Object.fromEntries(ns.map((n) => [L(n), 1])) });
    expect(part12LessonsFinished(done([1, 2, 3, 4, 5, 6]) as never)).toBe(true);
    expect(part12LessonsFinished(done([1, 2, 3, 4, 5]) as never)).toBe(false);
    expect(part12LessonsFinished(done([0, 1, 2, 3, 4, 5]) as never)).toBe(false);
  });
  it("shows the scored test when open; the self-check (pair F, no help) otherwise; each state has its own closing text", () => {
    const states = ["ai", "used", "limit"] as const;
    expect(lesson7StateOf(ctx())).toBe("off");
    expect(lesson7StateOf(ctx({}, { lesson7Ai: true }))).toBe("ai");
    const text = new Set<string>();
    for (const s of states) {
      const c = ctx({}, { lesson7State: s });
      expect(lesson7StateOf(c)).toBe(s);
      expect(screen(L(7), "p12-7-self").skip?.(c)).toBe(s === "ai");
      expect(screen(L(7), "p12-7-done").button?.(c)).toBe(s === "ai" ? "Sinovni boshlash" : "6-darsga o’tish"); // v2: on to the exam-day rules
      text.add(JSON.stringify(screen(L(7), "p12-7-done").items(c)));
    }
    text.add(JSON.stringify(screen(L(7), "p12-7-done").items(ctx())));
    expect(text.size).toBe(4);
    const self = screen(L(7), "p12-7-self").items(ctx()).flatMap((i) => (i.kind === "p12" ? [i.piece] : []));
    expect(self).toContainEqual({ type: "pictures", pair: "F" });
    expect(self).toContainEqual({ type: "full-task", task: "f", help: "final" });
  });
  it("without an earlier scored attempt the result is compared with lesson 4's results (no-baseline line)", () => {
    const line = lesson7Line({ kind: "first" }, "1.2");
    expect(line).toContain("4-darsdagi natijangiz bilan solishtiramiz");
    expect(line).not.toMatch(/fail|muvaffaqiyatsiz|o’tmadi|yiqildi/i);
    expect(lesson7Line({ kind: "first" }, "1.1")).not.toBe(line);
  });
});
