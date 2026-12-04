import { describe, expect, it } from "vitest";
import { LESSON_FLOWS, getLessonFlow, type Item, type LessonContext, type LessonFlow } from "./index";
import { PART3_MAP, mapStates, previousLesson } from "./map";
import { PART3_B1_SPEC_TEXT } from "./part3-spec-text";
import { PART3_CARDS, getPart3Card } from "./part3-cards";
import { PART3_AUDIO } from "./part3-audio";
import { MODEL_CARD_1, SKELETON, modelText, skeletonRound } from "./part3-skeleton";
import { l1FirstTry } from "./part3-lesson-1";
import { isProgressStep, clearLessonRetryResults } from "@/domain/lessons/progress";

const base: LessonContext = { intro: { exam: { kind: "none" } }, details: {}, extras: {}, roundPeeks: {}, answers: {}, mistakes: {} };
const STEPS = ["part-3-lesson-0", "part-3-lesson-1", "part-3-lesson-2a", "part-3-lesson-2b"] as const;
const flows = STEPS.map((s) => getLessonFlow(s)!);

/** The student-facing words of an item. */
function words(item: Item): string[] {
  switch (item.kind) {
    case "msg": return [item.text];
    case "card": return [item.title ?? "", ...item.lines.map((l) => l.text)];
    case "p3-audio": return [item.text];
    case "p3-task": return [item.title ?? ""];
    case "choice": return item.options.flatMap((o) => [o.label, ...(o.right ?? []), ...(o.wrong ?? [])]);
    default: return [];
  }
}
/** Everything a flow can show, over the answers that change its text. */
function allText(flow: LessonFlow): string {
  const variants: LessonContext[] = [
    base,
    { ...base, answers: { "p3-1-sherbek": "against", "p3-1-both": "sherbek", "p3-2b-r3": "peek-0" } },
    { ...base, answers: { "p3-1-sherbek": "for", "p3-1-both": "dilnoza", "p3-2b-r3": "peek-2", "p3-2b-notebook-skip": "skipped" } },
  ];
  return flow.screens.flatMap((sc) => [sc.button?.(base) ?? "", sc.skipTo?.label ?? "", sc.retry?.label ?? "", ...variants.flatMap((v) => sc.items(v).flatMap(words))]).join("\n");
}

describe("Part 3 lessons 0–2b (B1)", () => {
  it("are registered in order, each linking to the next, and progress is kept for them", () => {
    const steps = LESSON_FLOWS.map((l) => l.step);
    expect(steps.filter((s) => s.startsWith("part-3-lesson-")).slice(0, 4)).toEqual([...STEPS]);
    expect(flows.map((f) => f.next.href)).toEqual(["/learn/part-3-lesson-1", "/learn/part-3-lesson-2a", "/learn/part-3-lesson-2b", "/learn/part-3-lesson-3"]);
    for (const s of PART3_MAP) expect(isProgressStep(s.step)).toBe(true);
  });

  it("the Part 3 map: order, labels, titles and times", () => {
    expect(PART3_MAP.map((l) => [l.step, l.label, l.part, l.title, l.minutes])).toEqual([
      ["part-3-lesson-0", "0-dars", undefined, "Part 3 haqida", 1],
      ["part-3-lesson-1", "1-dars", undefined, "Ikki sir", 3],
      ["part-3-lesson-2a", "2-dars", "1-qism", "Skelet", 8],
      ["part-3-lesson-2b", "2-dars", "2-qism", "Skelet", 11],
      ["part-3-lesson-3", "3-dars", undefined, "Fikrni kengaytirish", 6],
      ["part-3-lesson-4", "4-dars", undefined, "To’liq javob", 7],
      ["part-3-lesson-5", "5-dars", undefined, "Imtihon kuni qoidalari", 2],
      ["part-3-lesson-6", "6-dars", undefined, "Mashq va yakuniy sinov", 15],
    ]);
    expect(mapStates({ "part-3-lesson-0": 1 }, PART3_MAP).slice(0, 3)).toEqual(["done", "current", "next"]);
    expect(previousLesson("part-3-lesson-0")).toBeNull();
    expect(previousLesson("part-3-lesson-2b")).toBe("part-3-lesson-2a");
    expect(previousLesson("part-2-lesson-1")).toBe("part-2-lesson-0");
  });

  it("every Uzbek string of the spec is in the lessons, word for word (including the ’ apostrophe)", () => {
    const text = flows.map(allText).join("\n");
    const missing = PART3_B1_SPEC_TEXT.filter((s) => !text.includes(s));
    expect(missing).toEqual([]);
    expect(text).not.toMatch(/Izoh/);
  });

  it("lesson 0 has no warm-up, no answer map and no recording; lesson 2 has the map from its first screen", () => {
    for (const sc of flows[0].screens) expect(sc.answerMap).toBeUndefined();
    for (const f of [flows[2], flows[3]]) for (const sc of f.screens) expect(sc.answerMap).toBeDefined();
    expect(flows[2].screens[0].answerMap!.parts).toEqual([undefined, undefined, undefined, undefined]);
    expect(flows[2].screens.at(-1)!.answerMap!.parts).toEqual(["done", "done", undefined, undefined]);
    expect(flows[3].screens.at(-1)!.answerMap!.parts).toEqual(["done", "done", "done", "done"]);
  });

  it("the task card is written on every screen that uses it (lessons 1 and 2 show the whole card next to its answer)", () => {
    const has = (f: LessonFlow, id: string) => f.screens.find((s) => s.id === id)!.items(base).some((i) => i.kind === "p3-task");
    for (const id of ["p3-1-2", "p3-1-4", "p3-1-5", "p3-1-6"]) expect(has(flows[1], id)).toBe(true);
    for (const id of ["p3-1-1", "p3-1-3", "p3-1-7"]) expect(has(flows[1], id)).toBe(false);
    for (const f of [flows[2], flows[3]]) for (const sc of f.screens) {
      const wantsTask = !["p3-2a-done", "p3-2b-notebook", "p3-2b-compare", "p3-2b-done"].includes(sc.id);
      expect(sc.items(base).some((i) => i.kind === "p3-task"), sc.id).toBe(wantsTask);
    }
    // Every recording sits under a task card on the same screen.
    for (const f of flows) for (const sc of f.screens) {
      const items = sc.items(base);
      if (items.some((i) => i.kind === "p3-audio" || (i.kind === "p3-skeleton" && i.audio))) expect(items.some((i) => i.kind === "p3-task"), sc.id).toBe(true);
    }
    expect(flows[1].screens.find((s) => s.id === "p3-1-6")!.items(base).find((i) => i.kind === "p3-task")).toMatchObject({ highlight: "teaches independence" });
  });

  it("lesson 1: the feedback follows the pick; the fix must be got right; the result line is honest", () => {
    const fb = (id: string, answers: Record<string, string>) => flows[1].screens.find((s) => s.id === id)!.items({ ...base, answers })[0];
    expect(fb("p3-1-3", { "p3-1-sherbek": "against" })).toMatchObject({ tone: "good" });
    expect(fb("p3-1-3", { "p3-1-sherbek": "for" })).toMatchObject({ tone: "mistake" });
    expect(fb("p3-1-5", { "p3-1-both": "sherbek" })).toMatchObject({ kind: "p3-task" }); // the task card stays above the feedback
    const fb5 = (answer: string) => flows[1].screens.find((s) => s.id === "p3-1-5")!.items({ ...base, answers: { "p3-1-both": answer } })[1];
    expect(fb5("sherbek")).toMatchObject({ tone: "good" });
    expect(fb5("dilnoza")).toMatchObject({ tone: "mistake" });
    const fix = flows[1].screens.find((s) => s.id === "p3-1-6")!.items(base).find((i) => i.kind === "choice");
    expect(fix).toMatchObject({ retry: true });
    expect(fix!.kind === "choice" && fix!.options.map((o) => !!o.correct)).toEqual([false, true, false]);
    expect(l1FirstTry({ answers: { "p3-1-sherbek": "against", "p3-1-both": "sherbek" }, mistakes: {} })).toBe(3);
    expect(l1FirstTry({ answers: { "p3-1-sherbek": "for", "p3-1-both": "sherbek" }, mistakes: { "p3-1-fix": 2 } })).toBe(1);
    const done = flows[1].screens.at(-1)!;
    const lines = (ctx: LessonContext) => JSON.stringify(done.items(ctx));
    expect(lines({ ...base, answers: { "p3-1-sherbek": "against", "p3-1-both": "sherbek" } })).toContain("Natijangiz: 3 / 3 topshiriq birinchi urinishda ✓");
    expect(lines({ ...base, answers: { "p3-1-sherbek": "for", "p3-1-both": "sherbek" } })).toContain("Natijangiz: 2 / 3 birinchi urinishda, 3 / 3 bajarildi");
  });

  it("lesson 2b milestone is honest: the claim only after round 3 with no peek; otherwise a retry to round 3", () => {
    const done = flows[3].screens.at(-1)!;
    const first = (answers: Record<string, string>) => done.items({ ...base, answers })[0];
    expect(first({ "p3-2b-r3": "peek-0" })).toMatchObject({ tone: "good", text: expect.stringContaining("✓ Skelet tayyor!") });
    expect(first({ "p3-2b-r3": "peek-1" })).not.toHaveProperty("tone");
    expect(done.retry!.screenId).toBe("p3-2b-r3");
    expect(done.retry!.when({ ...base, answers: { "p3-2b-r3": "peek-0" } })).toBe(false);
    expect(done.retry!.when({ ...base, answers: { "p3-2b-r3": "peek-3" } })).toBe(true);
    expect(clearLessonRetryResults("part-3-lesson-2b", "p3-2b-r3", { answers: { "p3-2b-r3": "peek-3", other: "x" }, roundPeeks: {}, practice: {} }).answers).toEqual({ other: "x" });
    // The notebook can be skipped; the finish screen then reminds them to write it later.
    expect(JSON.stringify(done.items({ ...base, answers: { "p3-2b-notebook-skip": "skipped" } }))).toContain("Daftaringizga skeletni qo’lda yozib qo’ying");
    expect(JSON.stringify(done.items(base))).not.toContain("Daftaringizga");
  });

  it("rounds get harder: full → first letters → hidden; only skeleton words change, ideas and labels stay", () => {
    const parts = ["KIRISH", "TARAFDOR"] as const;
    const r = ([1, 2, 3] as const).map((n) => skeletonRound(parts, n));
    expect(r[0].texts).toEqual(r[1].texts);
    const toks = (n: 0 | 1 | 2) => r[n].tokens.flat();
    expect(toks(0).every((t) => !t.hidden)).toBe(true);
    expect(toks(1).filter((t) => t.hidden).every((t) => /^\p{L}_$/u.test(t.shown))).toBe(true);
    expect(toks(2).filter((t) => t.hidden).every((t) => t.shown === "_")).toBe(true);
    for (const n of [1, 2] as const) {
      expect(toks(n).filter((t) => t.idea).map((t) => t.word)).toEqual(toks(0).filter((t) => t.idea).map((t) => t.word));
      expect(toks(n).filter((t) => t.label).map((t) => t.word)).toEqual(["KIRISH", "TARAFDOR"]);
      expect(toks(n).filter((t) => !t.hidden).length).toBeGreaterThan(0);
    }
    // Round 3 hides at least as much as round 2 (the Part 2 bug: round 3 was easier).
    expect(toks(2).filter((t) => t.hidden).length).toBe(toks(1).filter((t) => t.hidden).length);
    expect(r[2].texts.length).toBe(5);
    expect(skeletonRound(["QARSHI", "XULOSA"], 3).texts.length).toBe(5);
  });

  it("the skeleton is the one in the spec and the model answer is built from it", () => {
    const flat = (p: keyof typeof SKELETON) => SKELETON[p].flat().filter((s) => s.k !== "slot").map((s) => s.t).join(" ");
    expect(flat("KIRISH")).toContain("These days, many people argue that");
    expect(flat("TARAFDOR")).toContain("those who agree with this idea say that");
    expect(flat("TARAFDOR")).toContain("What's more,");
    expect(flat("QARSHI")).toContain("those who disagree also have a point.");
    expect(flat("XULOSA")).toContain("Taking everything into account, I believe that");
    expect(SKELETON.TARAFDOR.concat(SKELETON.QARSHI, SKELETON.KIRISH, SKELETON.XULOSA).flat().filter((s) => s.k === "slot")).toHaveLength(11);
    expect(modelText().split(" ").length).toBeGreaterThan(120);
    expect(modelText()).toContain(MODEL_CARD_1.for1);
    const green = SKELETON.TARAFDOR.concat(SKELETON.QARSHI, SKELETON.XULOSA).flat().filter((s) => s.k === "g").map((s) => s.t);
    expect(green).toEqual(expect.arrayContaining(["those who agree with this idea say that", "This is because", "which means that", "Taking everything into account, I believe that"]));
  });

  it("cards 1–7 are the spec's; recordings are named placeholders for Umid", () => {
    expect(PART3_CARDS.map((c) => c.statement)).toEqual([
      "Students should be allowed to use phones at school.",
      "Homework should be banned in schools.",
      "Public transport in cities should be free.",
      "Children should learn to cook at school.",
      "Working from home is better than working in an office.",
      "Social media companies should be responsible for what their users post.",
      "Every student should learn a second foreign language at school.",
    ]);
    expect(getPart3Card("p3-card-2").meanings.independence).toBe("mustaqillik");
    for (const c of PART3_CARDS) expect(c.forPoints).toHaveLength(3);
    const files = Object.values(PART3_AUDIO).map((a) => a.file);
    expect(new Set(files).size).toBe(files.length);
    for (const f of files) expect(f).toMatch(/^p3-l\d-[a-z0-9-]+\.mp3$/);
    for (const f of flows) for (const sc of f.screens) for (const i of sc.items(base)) {
      if (i.kind === "p3-audio") expect(PART3_AUDIO[i.audio]).toBeDefined();
      if (i.kind === "p3-skeleton" && i.audio) expect(PART3_AUDIO[i.audio.audio]).toBeDefined();
    }
  });

  it("no AI call, no timer that starts by itself, no warm-up in these lessons", () => {
    for (const f of flows) for (const sc of f.screens) for (const i of sc.items(base)) {
      expect(["prep", "practice", "speak", "bridge-attempt"]).not.toContain(i.kind);
    }
  });
});
