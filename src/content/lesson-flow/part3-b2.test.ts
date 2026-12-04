import { describe, expect, it } from "vitest";
import { LESSON_FLOWS, getLessonFlow, type Item, type LessonContext, type LessonFlow } from "./index";
import { PART3_B2_LEFT_FOR_B3, PART3_B2_SPEC_TEXT } from "./part3-b2-spec-text";
import { COPY } from "./part3-b2-copy";
import { getPart3Card } from "./part3-cards";
import { REASON_CHIPS } from "./part3-shared";
import { FLIP_EXAMPLE, l4Passed, l4Side } from "./part3-lesson-4";
import { l3Good, l3Passed } from "./part3-lesson-3";
import { PART3_MAP } from "./map";
import { clearLessonRetryResults, isProgressStep } from "@/domain/lessons/progress";
import { encodePrep, encodeTake } from "@/domain/part3/answer-check";

const base: LessonContext = { intro: { exam: { kind: "none" } }, details: {}, extras: {}, roundPeeks: {}, answers: {}, mistakes: {} };
const flow3 = getLessonFlow("part-3-lesson-3")!;
const flow4 = getLessonFlow("part-3-lesson-4")!;

const take = (checks: [number, number, number, number]) =>
  encodeTake({ seconds: 112, peeks: 2, heard: true, checks: { both: !!checks[0], reasons: !!checks[1], conclusion: !!checks[2], own: !!checks[3] }, repeated: false });

/** The student-facing words of an item. */
function words(item: Item): string[] {
  switch (item.kind) {
    case "msg": return [item.text];
    case "card": return [item.title ?? "", ...item.lines.map((l) => l.text)];
    case "p3-reasons": return ["Tayyor sabablar", item.example, ...REASON_CHIPS.flatMap((c) => [c.word, c.hint])];
    case "p3-build": return [item.step1, item.step2].flatMap((s) => [s.prompt, ...s.options.flatMap((o) => [o.label, o.chip ?? "", o.note ?? ""])]);
    case "p3-my-answer": return ["To’liq javobimni ko’rish"];
    default: return [];
  }
}
function allText(flow: LessonFlow, variants: LessonContext[]): string {
  return flow.screens.flatMap((sc) => [sc.button?.(base) ?? "", sc.retry?.label ?? "", ...variants.flatMap((v) => sc.items(v).flatMap(words))]).join("\n");
}
/** Every string of the speaking pieces (COPY), the functions called with the spec's own examples. */
const copyText = (): string =>
  [
    ...Object.values(COPY).flatMap((v) => (typeof v === "string" ? [v] : typeof v === "function" ? [(v as (...a: never[]) => string)(...([1, 0, "1:52"].slice(0, v.length) as never[]))] : Object.values(v).flatMap((h) => [h.title, h.body]))),
    COPY.sayHeader(1),
    COPY.prepCount(0, 0),
    COPY.time("1:52"),
    COPY.peeked(2),
    FLIP_EXAMPLE("advantages"),
  ].join("\n");

const passed3: LessonContext = { ...base, answers: { "p3-3-say": "g3" } };
const failed3: LessonContext = { ...base, answers: { "p3-3-say": "g1" } };
const passed4: LessonContext = { ...base, answers: { "p3-4-prep": "a-f01-a02", "p3-4-answer": take([1, 1, 1, 1]) } };
const failed4: LessonContext = { ...base, answers: { "p3-4-prep": "d-f01-a02", "p3-4-answer": take([0, 1, 1, 1]) } };
const everything = [allText(flow3, [base, passed3, failed3]), allText(flow4, [base, passed4, failed4]), copyText()].join("\n");

describe("Part 3 lessons 3 and 4 (B2)", () => {
  it("are registered after 2b, in order, lesson 3 → 4 → home (B3 adds lesson 5)", () => {
    expect(LESSON_FLOWS.map((l) => l.step).slice(-3)).toEqual(["part-3-lesson-2b", "part-3-lesson-3", "part-3-lesson-4"]);
    expect(getLessonFlow("part-3-lesson-2b")!.next.href).toBe("/learn/part-3-lesson-3");
    expect(flow3.next.href).toBe("/learn/part-3-lesson-4");
    expect(flow3.screens.at(-1)!.button!(base)).toBe("4-darsga o’tish");
    expect(flow4.next.href).toBe("/dashboard");
    expect(flow4.screens.at(-1)!.button!(base)).toBe("Bosh sahifaga");
    expect(flow4.screens.at(-1)!.finish).toBe(true);
    for (const step of ["part-3-lesson-3", "part-3-lesson-4"]) {
      expect(isProgressStep(step)).toBe(true);
      expect(PART3_MAP.some((l) => l.step === step)).toBe(true);
    }
    expect(flow3.number).toBe(3);
    expect(flow4.number).toBe(4);
  });

  it("every Uzbek string of the spec is on a screen word for word (lesson 4's link to lesson 5 waits for B3)", () => {
    const missing = PART3_B2_SPEC_TEXT.filter((text) => !everything.includes(text));
    expect(missing).toEqual([]);
    for (const text of PART3_B2_LEFT_FOR_B3) expect(everything.includes(text)).toBe(false);
  });

  it("every apostrophe in the lessons is the ’ of the spec", () => {
    const uzbek = [...PART3_B2_SPEC_TEXT, everything].join("\n").split("\n").filter((line) => /[a-z]['‘]\w/.test(line) && !/"[^"]*'[^"]*"/.test(line));
    expect(uzbek).toEqual([]);
  });

  it("lesson 3.1 shows card 3 in full with 'cleaner air' highlighted, then the 2-step and ready-reason cards", () => {
    const items = flow3.screens[0].items(base);
    expect(items.map((i) => i.kind)).toEqual(["msg", "p3-task", "card", "msg", "p3-reasons"]);
    expect(items[1]).toMatchObject({ card: "p3-card-3", highlight: "cleaner air", tapWords: true });
    expect(REASON_CHIPS.map((c) => c.word)).toEqual(["vaqt", "pul", "sog’liq", "kelajak", "xavfsizlik"]);
  });

  it("lesson 3.2: one task per point, step 1 right before step 2, each step has exactly one wrong option; point 1 moves on by itself", () => {
    const [one, two] = flow3.screens.slice(1, 3);
    const builds = [one, two].map((s) => s.items(base).find((i) => i.kind === "p3-build")!) as Extract<Item, { kind: "p3-build" }>[];
    expect(builds.map((b) => b.point)).toEqual(["less traffic", "very expensive for the government"]);
    expect(builds.map((b) => !!b.advance)).toEqual([true, false]);
    for (const b of builds) {
      expect(b.step1.options.filter((o) => o.correct)).toHaveLength(1);
      expect(b.step1.options.filter((o) => !o.correct)).toHaveLength(2);
      expect(b.step2.options.filter((o) => o.correct)).toHaveLength(2);
      expect(b.step2.options.filter((o) => !o.correct)).toHaveLength(1);
      for (const o of [...b.step1.options, ...b.step2.options].filter((o) => !o.correct)) expect(o.note).toBeTruthy();
    }
    expect(one.button).toBeUndefined();
    expect(two.button!(base)).toBe("Endi gapirib ko’ring");
    expect(builds[0].step2.options[1].chip).toBe("vaqt");
    expect(builds[1].step2.options[0].chip).toBe("pul");
  });

  it("lesson 3.3: the three points in order on card 3", () => {
    const say = flow3.screens[3].items(base).find((i) => i.kind === "p3-say") as Extract<Item, { kind: "p3-say" }>;
    expect(say.card).toBe("p3-card-3");
    expect(say.points).toEqual([
      { side: "FOR", point: "helps poor families" },
      { side: "AGAINST", point: "buses become overcrowded" },
      { side: "AGAINST", point: "higher taxes for everyone" },
    ]);
  });

  it("lesson 3's milestone is honest: the congratulation only when 2 or 3 points had a sentence and a reason", () => {
    expect([0, 1, 2, 3].map((n) => l3Good({ answers: { "p3-3-say": `g${n}` } }))).toEqual([0, 1, 2, 3]);
    expect([l3Passed(base), l3Passed({ answers: { "p3-3-say": "g2" } }), l3Passed(passed3)]).toEqual([false, true, true]);
    const done = flow3.screens.at(-1)!;
    const text = (ctx: LessonContext) => done.items(ctx).map((i) => (i.kind === "msg" ? i.text : ""));
    expect(text(passed3)[0]).toBe("✓ Tabriklayman! Endi istalgan qisqa fikrni to’liq gapga aylantirib, sabab qo’sha olasiz.");
    expect(text(failed3)[0]).toContain("Usulni o’rgandingiz, lekin hali to’liq chiqmadi");
    expect(text(failed3).join()).not.toContain("Tabriklayman");
    expect(done.retry!.when(failed3)).toBe(true);
    expect(done.retry!.when(passed3)).toBe(false);
    expect(done.retry!.screenId).toBe("p3-3-say");
  });

  it("lesson 4: card 3 in full on every screen that asks something; the minute does not start by itself", () => {
    for (const id of ["p3-4-1", "p3-4-speak", "p3-4-result"]) expect(flow4.screens.find((s) => s.id === id)!.items(base).some((i) => i.kind === "p3-task" && i.card === "p3-card-3")).toBe(true);
    // The preparation screen's card is the preparation piece itself (paused until "Tayyorlanishni boshlash").
    expect(flow4.screens.find((s) => s.id === "p3-4-prep")!.items(base).map((i) => i.kind)).toEqual(["msg", "p3-prep"]);
    expect(flow4.screens.map((s) => s.id)).toEqual(["p3-4-1", "p3-4-prep", "p3-4-speak", "p3-4-result", "p3-4-flip", "p3-4-done"]);
  });

  it("lesson 4.5 shows the side the student did not pick, and swaps only the two words", () => {
    const flip = flow4.screens.find((s) => s.id === "p3-4-flip")!;
    const lines = (ctx: LessonContext) => (flip.items(ctx).find((i) => i.kind === "card") as Extract<Item, { kind: "card" }>).lines.map((l) => l.text);
    expect(l4Side(passed4)).toBe("advantages");
    expect(l4Side(failed4)).toBe("disadvantages");
    expect(lines(passed4)[1]).toContain("the **disadvantages** are more important, because **___**");
    expect(lines(failed4)[0]).toContain("the **disadvantages** are more important");
    expect(lines(failed4)[1]).toContain("the **advantages** are more important, because **___**");
    expect(flip.items(failed4).filter((i) => i.kind === "msg").map((i) => (i as { text: string }).text).join("\n")).toContain("Hozir siz disadvantages ni tanladingiz.");
    expect(FLIP_EXAMPLE("advantages")).toBe("…because free transport would cost the government too much money.");
    expect(FLIP_EXAMPLE("disadvantages")).toBe("…because it helps poor families.");
  });

  it("lesson 4's milestone is honest: the congratulation, the full map and '2:00 / 2:00' only when all four checks are ✓", () => {
    expect([l4Passed(base), l4Passed(passed4), l4Passed(failed4)]).toEqual([false, true, false]);
    const done = flow4.screens.at(-1)!;
    const items = (ctx: LessonContext) => done.items(ctx);
    expect(items(passed4)[0]).toMatchObject({ kind: "p3-map", map: { parts: ["done", "done", "done", "done"], seconds: 120 } });
    expect(items(passed4).some((i) => i.kind === "msg" && i.text === "✓ Tabriklayman! Birinchi to’liq Part 3 javobingiz tayyor: 2 daqiqa.")).toBe(true);
    expect(items(failed4).some((i) => i.kind === "p3-map")).toBe(false);
    expect(items(failed4).map((i) => (i.kind === "msg" ? i.text : "")).join()).not.toContain("Tabriklayman");
    expect(done.retry!.when(failed4)).toBe(true);
    expect(done.retry!.when(passed4)).toBe(false);
    expect(done.retry!.screenId).toBe("p3-4-prep");
    // The student's own ticks (p3-4-result) win over what the browser heard.
    expect(l4Passed({ answers: { "p3-4-answer": take([0, 0, 0, 0]), "p3-4-result": take([1, 1, 1, 1]) } })).toBe(true);
  });

  it("card 3: every word of its points has an Uzbek meaning to tap", () => {
    const card = getPart3Card("p3-card-3");
    const wordsOf = [...card.forPoints, ...card.againstPoints].flatMap((p) => p.split(" "));
    expect([...new Set(wordsOf.filter((w) => !card.meanings[w]))]).toEqual(["for", "the"]);
  });

  it("a retry clears only what its milestone reads", () => {
    const answers = { "p3-3-say": "g1", "p3-3-build-1": "done", "p3-4-prep": encodePrep({ side: "advantages", forPicks: [0], againstPicks: [], auto: false }), "p3-4-answer": "x", "p3-4-result": "y", "p3-4-flip": "ok" };
    const r = { answers, roundPeeks: {}, practice: {} };
    expect(clearLessonRetryResults("part-3-lesson-3", "p3-3-say", r).answers).toEqual({ "p3-3-build-1": "done", "p3-4-prep": answers["p3-4-prep"], "p3-4-answer": "x", "p3-4-result": "y", "p3-4-flip": "ok" });
    expect(clearLessonRetryResults("part-3-lesson-4", "p3-4-prep", r).answers).toEqual({ "p3-3-say": "g1", "p3-3-build-1": "done" });
  });

  it("lesson answers stay short ids (the server keeps only letters, digits, - and _)", () => {
    expect(take([1, 0, 1, 0])).toMatch(/^[A-Za-z0-9_-]{1,60}$/);
    expect(encodePrep({ side: "disadvantages", forPicks: [0, 2], againstPicks: [1, 2], auto: true })).toMatch(/^[A-Za-z0-9_-]{1,60}$/);
  });
});
