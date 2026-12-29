import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { MOCK_PARTS } from "@/domain/speaking/full-mock";
import { demoMockOptions, demoMockResult, type DemoMockOptions } from "@/server/demo/demo-mock";
import { MockResult } from "./MockResult";
import { NOT_DONE_PART, teacherRatingOf, type MockPartSource, type MockResultSource } from "./part-source";
import { bandsOf, buildMockResultView, teacherEstimate, mockQuickWinsOf, partToRaise, weakestPart } from "./view-model";

const LABELS = ["Below", "Lower A", "Higher A", "Lower B", "Higher B", "Above"].map((label, band) => ({ band, label }));

/** A scored part with a band and a fix whose gap to its target is `gap`. */
function scored(part: ExamPartId, band: number, over: Partial<MockPartSource> = {}, gap = 2): MockPartSource {
  return {
    part,
    attemptId: `a-${part}`,
    taskTitle: `Task ${part}`,
    state: "scored",
    reason: null,
    band: { band, label: ["Below B1", "Lower B1", "Higher B1", "Lower B2", "Higher B2", "Above B2"][band], bandMax: 5, targetBand: band + gap },
    detailHref: `/result/a-${part}`,
    fix: { gap, view: { label: `Fix ${part}`, quoteLabel: "Siz aytdingiz", quote: `q${part}`, adviceLabel: "Buning o’rniga sinang", tryInstead: `t${part}`, goal: null }, retryHref: `/retry/${part}`, lesson: null, shortcuts: [] },
    teacher: null,
    ...over,
  };
}
const scoring = (part: ExamPartId): MockPartSource => ({ ...NOT_DONE_PART(part), attemptId: `a-${part}`, state: "scoring", taskTitle: `Task ${part}`, detailHref: `/result/a-${part}` });
const source = (parts: MockPartSource[], status: MockResultSource["status"] = "finished"): MockResultSource => ({ id: "m1", status, createdAt: "2026-11-11T10:00:00.000Z", finishedAt: null, parts });
const four = (bands: [number, number, number, number]) => MOCK_PARTS.map((p, i) => scored(p, bands[i]));

describe("the estimate on the page", () => {
  it("shows the level and, under it, the exact line of docs/official-scale.md", () => {
    const view = buildMockResultView(source(four([3, 3, 4, 4])));
    expect(view.headline).toEqual({ kind: "level", level: "B2" });
    // Bands 3 + 3 + 4 + 4 = raw 14 -> 51 / 75 (official table) -> B2 (official bands).
    expect(view.levels).toEqual([{ name: "CEFRO", value: "B2", score: 51 }]);
    expect(view.line).toBe("Faqat speaking. Bu mock bo’yicha taxminiy baho, rasmiy UZBMB bahosi emas.");
    expect(view.title).toBe("Mock imtihon · 11.11.26");
  });

  it("reads each part's band from scored parts only", () => {
    expect(bandsOf([scored("1.1", 4), scoring("1.2"), NOT_DONE_PART("2"), scored("3", 5, { state: "not_scored", reason: "too_short", band: null })])).toEqual({
      "1.1": 4,
      "1.2": null,
      "2": null,
      "3": null,
    });
  });

  it("says 'Taxminiy baho hali tayyor emas' and names the parts, with no level, while a needed part is scoring, missing or has no AI band", () => {
    const parts = [scored("1.1", 4), scored("1.2", 3), scoring("2"), { ...scored("3", 0), state: "not_scored" as const, reason: "ai_pending" as const, band: null, fix: null }];
    const view = buildMockResultView(source(parts));
    expect(view.headline).toEqual({ kind: "not_ready", title: "Taxminiy baho hali tayyor emas", reason: "Part 2: hali baholanmoqda · Part 3: hali AI bahosi yo’q." });
    expect(view.levels).toEqual([{ name: "CEFRO", value: null, score: null }]);
    const unfinished = buildMockResultView(source([scored("1.1", 4), NOT_DONE_PART("1.2"), NOT_DONE_PART("2"), NOT_DONE_PART("3")], "not_finished"));
    expect(unfinished.headline).toMatchObject({ kind: "not_ready", reason: "Part 1.2: bajarilmagan · Part 2: bajarilmagan · Part 3: bajarilmagan." });
    // A part that only Part 1.1 lacks does not stop the estimate: the rule does not read it.
    expect(buildMockResultView(source([scoring("1.1"), scored("1.2", 3), scored("2", 3), scored("3", 3)])).headline.kind).toBe("level");
  });
});

describe("two levels side by side", () => {
  const rated = (band: number) => ({ band, level: "B2" });
  it("shows 'Ustozingiz' beside CEFRO once the teacher rated every part the rule needs, and never instead of it", () => {
    const parts = four([3, 3, 4, 4]).map((p) => (p.part === "1.1" ? p : { ...p, teacher: rated(3) }));
    const view = buildMockResultView(source(parts));
    // The teacher rated 1.2, 2 and 3 only (not Part 1.1): no score from their marks, only the interim level.
    expect(view.levels).toEqual([
      { name: "CEFRO", value: "B2", score: 51 },
      { name: "Ustozingiz", value: "B2", score: null },
    ]);
    expect(view.rows.map((r) => r.teacherLevel)).toEqual([null, "B2", "B2", "B2"]);
  });

  it("can differ from ours: the teacher's level is their own, and the estimate stays ours", () => {
    // The teacher rated every part (5 + 5 + 5 + 5 = raw 20 -> 71 / 75 -> C1); the estimate stays ours (raw 14 -> 51 -> B2).
    const parts = four([3, 3, 4, 4]).map((p) => ({ ...p, teacher: p.part === "3" ? { band: 5, level: "C1" } : rated(5) }));
    const view = buildMockResultView(source(parts));
    expect(view.levels.map((l) => [l.name, l.value, l.score])).toEqual([["CEFRO", "B2", 51], ["Ustozingiz", "C1", 71]]);
  });

  it("shows nothing about a teacher when nobody rated, or when the rule's parts are only partly rated", () => {
    expect(buildMockResultView(source(four([3, 3, 4, 4]))).levels).toHaveLength(1);
    const partly = four([3, 3, 4, 4]).map((p) => (p.part === "2" ? { ...p, teacher: rated(3) } : p));
    const view = buildMockResultView(source(partly));
    expect(view.levels).toHaveLength(1);
    expect(view.rows[2].teacherLevel).toBe("B2"); // the one part they did rate still shows on its row
    expect(teacherEstimate(partly)).toBeNull();
  });

  it("shows the teacher's level even while the app's is not ready (the AI side may be empty)", () => {
    const parts = [scored("1.1", 3), { ...scored("1.2", 3), teacher: rated(3) }, { ...scored("2", 3), teacher: rated(3) }, { ...scoring("3"), teacher: rated(4) }];
    const view = buildMockResultView(source(parts));
    expect(view.levels).toEqual([
      { name: "CEFRO", value: null, score: null },
      { name: "Ustozingiz", value: "B2", score: null },
    ]);
  });

  it("turns a teacher's rating into a band and a level: their band, or the app's when they agreed", () => {
    expect(teacherRatingOf({ agrees: false, teacherBand: 4, appBand: 2 }, LABELS)).toEqual({ band: 4, level: "B" });
    expect(teacherRatingOf({ agrees: true, teacherBand: null, appBand: 3 }, LABELS)).toEqual({ band: 3, level: "B" });
    expect(teacherRatingOf({ agrees: false, teacherBand: 9, appBand: 3 }, LABELS)).toBeNull();
  });
});

describe("the rows", () => {
  it("is one row per part in exam order: band and level, 'Batafsil ko’rish' to the part's own result", () => {
    const view = buildMockResultView(source(four([3, 3, 4, 4])));
    expect(view.rows.map((r) => [r.partLabel, r.cefro?.level, r.cefro?.bandText, r.detailHref])).toEqual([
      ["Part 1.1", "B2", "Ball 3 · Lower B2", "/result/a-1.1"],
      ["Part 1.2", "B2", "Ball 3 · Lower B2", "/result/a-1.2"],
      ["Part 2", "B2", "Ball 4 · Higher B2", "/result/a-2"],
      ["Part 3", "B2", "Ball 4 · Higher B2", "/result/a-3"],
    ]);
  });

  it("fills in as parts are scored: 'Scoring Part 2…' until then", () => {
    const view = buildMockResultView(source([scored("1.1", 3), scored("1.2", 3), scoring("2"), scoring("3")]));
    expect(view.scoring).toBe(true);
    expect(view.rows.map((r) => r.status)).toEqual([null, null, "Part 2 baholanmoqda…", "Part 3 baholanmoqda…"]);
    const done = buildMockResultView(source(four([3, 3, 4, 4])));
    expect(done.scoring).toBe(false);
    expect(done.rows.every((r) => r.status === null)).toBe(true);
  });

  it("says why a part has no band", () => {
    const part = (reason: MockPartSource["reason"]): MockPartSource => ({ ...scored("2", 0), state: "not_scored", reason, band: null, fix: null });
    const text = (reason: MockPartSource["reason"]) => buildMockResultView(source([part(reason)])).rows[0].status;
    expect(text("too_short")).toBe("Baholash uchun juda qisqa");
    expect(text("no_speech")).toBe("Nutq topilmadi");
    expect(text("ai_pending")).toBe("AI bahosi hali tayyor emas");
    expect(text("failed")).toBe("Baholanmagan");
    expect(buildMockResultView(source([NOT_DONE_PART("3")])).rows[0].status).toBe("Bajarilmagan");
  });
});

describe("the biggest fix across the mock", () => {
  it("is the fix of the part furthest below its own target, with its retry; a tie goes to the earlier part", () => {
    const parts = [scored("1.1", 3, {}, 1), scored("1.2", 3, {}, 3), scored("2", 3, {}, 3), scored("3", 3, {}, 2)];
    expect(weakestPart(parts)?.part).toBe("1.2");
    const view = buildMockResultView(source(parts));
    expect(view.fix).toMatchObject({ partLabel: "Part 1.2", retryHref: "/retry/1.2", lesson: null, fix: { label: "Fix 1.2" } });
  });

  it("carries the lesson link when the part has one", () => {
    const withLesson = scored("2", 2, { fix: { gap: 3, view: { label: "Q3", quoteLabel: "Siz aytdingiz", quote: "x", adviceLabel: "Buning o’rniga sinang", tryInstead: "y", goal: "z" }, retryHref: "/retry/2", lesson: { href: "/lessons/l-t1?attempt=a-2", title: "Answer every question" }, shortcuts: [] } });
    const view = buildMockResultView(source([scored("1.2", 3), withLesson, scored("3", 3)]));
    expect(view.fix?.lesson).toEqual({ href: "/lessons/l-t1?attempt=a-2", title: "Answer every question" });
  });

  it("waits while any part is still scoring (it could change) and is empty when no part was scored", () => {
    const waiting = buildMockResultView(source([scored("1.1", 3), scoring("2")]));
    expect(waiting.fix).toBeNull();
    expect(waiting.fixWaiting).toBe(true);
    const none = buildMockResultView(source([NOT_DONE_PART("1.1"), NOT_DONE_PART("2")], "not_finished"));
    expect(none.fix).toBeNull();
    expect(none.fixWaiting).toBe(false);
  });
});

describe("not finished", () => {
  it("says 'Tugallanmagan' and keeps the parts that were done", () => {
    const view = buildMockResultView(source([scored("1.1", 3), scored("1.2", 3), NOT_DONE_PART("2"), NOT_DONE_PART("3")], "not_finished"));
    expect(view.notFinishedNote).toMatch(/^Tugallanmagan\./);
    expect(view.rows.map((r) => r.state)).toEqual(["scored", "scored", "not_done", "not_done"]);
    expect(buildMockResultView(source(four([3, 3, 4, 4]))).notFinishedNote).toBeNull();
  });
});

describe("the demo mock (mock mode) goes through the real evaluator types", () => {
  const BLACK = /class="[^"]*\bbg-primary text-on-primary\b/g;
  const render = (s: MockResultSource, demo = true) => renderToStaticMarkup(createElement(MockResult, { initial: s, demo, practiceHref: "/practice?mock=1", pricingHref: "/pricing?mock=1" }));
  const variants: [string, DemoMockOptions][] = [
    ["finished", {}],
    ["finished, with a teacher", { teacher: true }],
    ["scoring", { state: "scoring" }],
    ["not finished", { state: "unfinished" }],
    ["AI score not ready", { state: "pending" }],
  ];

  it("has four scored parts, a level, a fix with a retry, and only mock-mode links", async () => {
    const s = await demoMockResult();
    const view = buildMockResultView(s);
    expect(s.parts.map((p) => p.part)).toEqual(["1.1", "1.2", "2", "3"]);
    expect(view.headline.kind).toBe("level");
    expect(view.fix?.retryHref).toContain("mock=1");
    expect(view.rows.every((r) => r.detailHref?.includes("mock=1"))).toBe(true);
    for (const p of s.parts) expect(p.attemptId, p.part).toMatch(/^demo-mock-|^p3\./);
  });

  it("reads the demo switches, and anything else is the finished demo", () => {
    expect(demoMockOptions({ state: "scoring", teacher: "1" })).toEqual({ state: "scoring", teacher: true });
    expect(demoMockOptions({ state: "nope" })).toEqual({ state: "finished", teacher: false });
  });

  it.each(variants)("%s: one black button, no text under 11 px, no Passed / Failed, no certificate level, no 0-30 or 0-120 score", async (_name, options) => {
    const s = await demoMockResult(options);
    const html = render(s);
    // While parts are still being scored there is nothing to do yet, so no button is black (Mashq sahifasiga qaytish is quiet).
    expect((html.match(BLACK) ?? []).length).toBe(_name === "scoring" ? 0 : 1);
    expect(html).not.toMatch(/text-\[(\d|10)(\.\d+)?px\]|text-xs\b/);
    expect(html).not.toMatch(/\bpassed\b|\bfailed\b|certificate/i);
    expect(html).not.toMatch(/\b\d{1,3}\s?\/\s?(30|120)\b/);
    // The official 0-75 score appears only when all four parts are scored, and is labelled an estimate by the line under it.
    const full = options.state === undefined || options.state === "finished";
    expect(/Speaking: \d{1,2} \/ 75/.test(html)).toBe(full);
    expect(html).toContain("Faqat speaking. Bu mock bo’yicha taxminiy baho, rasmiy UZBMB bahosi emas.");
  });

  it("the demo with a teacher shows 'CEFRO: B1' and 'Ustozingiz: B2' with their /75 scores, next to each other", async () => {
    const html = render(await demoMockResult({ teacher: true }));
    // Demo bands 3 + 3 + 3 + 4 = raw 13 -> 49 -> B1; the demo teacher gives Part 2 one band more: raw 14 -> 51 -> B2.
    expect(html).toMatch(/CEFRO:<\/span> <span[^>]*>B1<\/span>/);
    expect(html).toMatch(/Ustozingiz:<\/span> <span[^>]*>B2<\/span>/);
    expect(html).toContain("Speaking: 49 / 75");
    expect(html).toContain("Speaking: 51 / 75");
    expect(html.indexOf("CEFRO:")).toBeLessThan(html.indexOf("Ustozingiz:"));
    const without = render(await demoMockResult());
    expect(without).not.toContain("Ustozingiz");
  });

  it("while scoring: 'Mock topshirildi', how many parts are in, no fix yet; 'Mashq sahifasiga qaytish' is quiet", async () => {
    const html = render(await demoMockResult({ state: "scoring" }));
    expect(html).toContain("Mock topshirildi");
    expect(html).toMatch(/4 qismdan 2 tasi baholandi|4<!-- --> qismdan <!-- -->2<!-- --> tasi baholandi/);
    expect(html).not.toContain("Taxminiy baho hali tayyor emas");
    expect(html).toContain("Part 2 baholanmoqda…");
    expect(html).toContain("Part 3 baholanmoqda…");
    expect(html).toContain("Barcha qismlar baholangach, asosiy tuzatishingiz chiqadi.");
    expect(html).not.toContain("Shu maqsad bilan qayta urinish");
    expect(html).not.toMatch(/bg-primary text-on-primary[^>]*>Mashq sahifasiga qaytish/);
  });

  it("EXPLAIN_V2 off (the default): today's screen, the generic mock fix and its retry, no plan card", async () => {
    const html = render(await demoMockResult());
    expect(html).not.toContain('data-testid="mock-plan"');
    expect(html).toContain('data-testid="mock-fix"');
    expect(html).toMatch(/bg-primary text-on-primary[^>]*>(<svg.*?<\/svg>)?Shu maqsad bilan qayta urinish/s);
  });

  it("EXPLAIN_V2 on: the plan card sits right under the score card (not above it), the retry lives on each part's page", async () => {
    const html = renderToStaticMarkup(createElement(MockResult, { initial: await demoMockResult(), demo: true, explain: true, practiceHref: "/practice?mock=1", pricingHref: "/pricing?mock=1" }));
    expect(html.indexOf('data-testid="mock-level"')).toBeGreaterThan(-1);
    expect(html.indexOf('data-testid="mock-plan"')).toBeGreaterThan(html.indexOf('data-testid="mock-level"'));
    expect(html.indexOf('data-testid="mock-plan"')).toBeLessThan(html.indexOf('data-testid="mock-parts"'));
    expect(html).not.toContain('data-testid="mock-fix"');
    expect(html).not.toContain('data-testid="reason-flag"'); // "Bu noto’g’ri" stays on each part page
    expect(html).toMatch(/Part [\d.]+( · [\d.]+)*: maqsadda/); // the good parts, one line
    expect(html).toMatch(/bg-primary text-on-primary[^>]*>Mashq sahifasiga qaytish/);
  });
});

describe("the level a teacher gave the whole mock (docs/v1-plan.md step 6)", () => {
  const rated = (band: number) => ({ band, level: "B2" });
  it("is shown as 'Ustozingiz' beside CEFRO's level, and wins over the rule applied to part ratings", () => {
    const parts = four([3, 3, 4, 4]).map((p) => (p.part === "1.1" ? p : { ...p, teacher: rated(3) })); // part ratings would say B2
    const view = buildMockResultView({ id: "m", status: "finished", createdAt: "2026-11-01T09:00:00.000Z", finishedAt: null, parts, teacherLevel: "C1" });
    expect(view.levels.map((l) => [l.name, l.value])).toEqual([["CEFRO", "B2"], ["Ustozingiz", "C1"]]);
  });

  it("shows nothing when the teacher gave no level for the mock and rated no part", () => {
    const view = buildMockResultView({ id: "m", status: "finished", createdAt: "2026-11-01T09:00:00.000Z", finishedAt: null, parts: four([3, 3, 4, 4]), teacherLevel: null });
    expect(view.levels.map((l) => l.name)).toEqual(["CEFRO"]);
  });

  it("a whole-mock level is shown even when the AI estimate is not ready: the teacher's level carries it", () => {
    const parts = four([3, 3, 4, 4]).map((p) => (p.part === "3" ? { ...p, state: "not_scored" as const, reason: "ai_pending" as const, band: null } : p));
    const view = buildMockResultView({ id: "m", status: "finished", createdAt: "2026-11-01T09:00:00.000Z", finishedAt: null, parts, teacherLevel: "B2" });
    expect(view.levels).toEqual([{ name: "CEFRO", value: null, score: null }, { name: "Ustozingiz", value: "B2", score: null }]);
  });
});

describe("the 0-75 speaking score (official UZBMB table), full mock only", () => {
  it("is on the CEFRO tile only when all four parts have a band, and carries its level from the official bands", () => {
    expect(buildMockResultView(source(four([5, 5, 5, 5]))).levels).toEqual([{ name: "CEFRO", value: "C1", score: 71 }]); // raw 20
    expect(buildMockResultView(source(four([3, 3, 3, 4]))).levels).toEqual([{ name: "CEFRO", value: "B1", score: 49 }]); // raw 13
    const html = renderToStaticMarkup(createElement(MockResult, { initial: source(four([3, 3, 4, 4])), demo: true, practiceHref: "/practice?mock=1", pricingHref: "/pricing?mock=1" }));
    expect(html).toContain("Speaking: 51 / 75");
    expect(html).toContain("Faqat speaking. Bu mock bo’yicha taxminiy baho, rasmiy UZBMB bahosi emas.");
  });

  it("falls back to the interim level, with no score, when Part 1.1 has no band", () => {
    const parts = [scoring("1.1"), scored("1.2", 3), scored("2", 3), scored("3", 3)];
    const view = buildMockResultView(source(parts));
    expect(view.levels).toEqual([{ name: "CEFRO", value: "B2", score: null }]);
    expect(renderToStaticMarkup(createElement(MockResult, { initial: source(parts), demo: true, practiceHref: "/practice?mock=1", pricingHref: "/pricing?mock=1" }))).not.toMatch(/\/ 75/);
  });

  it("a teacher's level for the whole mock has no score", () => {
    const view = buildMockResultView({ ...source(four([3, 3, 4, 4])), teacherLevel: "C1" });
    expect(view.levels[1]).toEqual({ name: "Ustozingiz", value: "C1", score: null });
  });
});

describe("a full mock whose Part 3 reads the prompts (Umid approved p3_reads_prompts, 6 Dec)", () => {
  it("shows the p3_reads_prompts shortcut on the mock result, opening its practice sheet", async () => {
    const { part3DemoEvaluation } = await import("@/server/demo/part3-demo");
    const { part3AttemptView, DEMO_PART3_KEY } = await import("@/server/demo/demo-mock");
    const { getArgumentTask } = await import("@/content/speaking/part3");
    const { toPublicArgumentTask } = await import("@/domain/speaking/argument-task");
    const { getArgumentRubric } = await import("@/server/evaluation/rubrics/q8");
    const { part3Source } = await import("./part-source");
    const demo = await demoMockResult();
    const key = DEMO_PART3_KEY;
    const evaluation = (await part3DemoEvaluation(key))!;
    // The same demo answer, but the evaluator says the student read the list of points: far below target so Part 3 is the weakest part.
    const result = structuredClone(evaluation.result);
    result.scoring.dependence = "reads_prompts";
    result.scoring.zero_reason = null;
    result.overlap.copied_ratio = 0.4;
    result.scoring.band = 1;
    result.scoring.dependence_cap = 1; // the cap that held the band, as the scorer stores it
    result.scoring.target_band = 4;
    const view = part3AttemptView(key, { ...evaluation, result });
    const task = getArgumentTask(view.taskId)!;
    const part3 = part3Source(view, { task: toPublicArgumentTask(task), links: { detail: "/result/p3", retry: "/retry/3", lesson: () => "/lessons/x" }, teacher: null });
    const mock = buildMockResultView({ ...demo, parts: demo.parts.map((p) => (p.part === "3" ? part3 : p)) });
    expect(getArgumentRubric(task).config.bands.length).toBeGreaterThan(0);
    expect(mock.fix?.partLabel).toBe("Part 3");
    expect(mock.fix?.shortcuts.map((s) => s.id)).toContain("p3_reads_prompts");
    const html = renderToStaticMarkup(createElement(MockResult, { initial: { ...demo, parts: demo.parts.map((p) => (p.part === "3" ? part3 : p)) }, demo: true, practiceHref: "/practice?mock=1", pricingHref: "/pricing?mock=1" }));
    expect(html).toContain("Ro’yxatdagi fikrlarni o’qib berdingiz");
  });

  it("the five detectors still waiting for the review CSV stay hidden", async () => {
    const { isApproved } = await import("@/features/shortcuts/approval");
    for (const id of ["p11_first_sentence", "p12_one_picture", "p12_better_words", "p12_wrong_template", "p3_no_intro_conclusion"] as const) expect(isApproved(id), id).toBe(false);
    for (const id of ["p11_unanswered", "p11_language_a2", "q2_missing", "story_off_card", "language_b1", "p3_one_side", "p3_reads_prompts", "p3_against_late"] as const) expect(isApproved(id), id).toBe(true);
  });
});

describe("which part the mock's advice leads with (27 and 29 Dec)", () => {
  /** The demo mock with other bands and one language level in every part; every quick win gains `gain` points. */
  const withBands = async (bands: [number, number, number, number], level: string, gains: [number, number, number, number] = [0, 0, 0, 0]) => {
    const demo = await demoMockResult();
    return MOCK_PARTS.map((id, i): MockPartSource => {
      const p = demo.parts.find((x) => x.part === id)!;
      const e = p.explanation!;
      return { ...p, explanation: { ...e, analysis: { ...e.analysis, band: bands[i], bandMax: id === "3" ? 6 : 5, facts: { ...e.analysis.facts, languageLevel: level } }, quickWins: e.quickWins.map((q) => ({ ...q, gain: gains[i] })) } };
    });
  };
  const lead = (parts: MockPartSource[], plan?: string) => mockQuickWinsOf(parts, plan).report?.part;

  it("a B2 student fills Part 1.1, then 1.2, to 5 before the harder parts, whatever the plan says (Umid, 29 Dec)", async () => {
    expect(lead(await withBands([3, 3, 3, 3], "B2"))).toBe("1.1");
    expect(lead(await withBands([5, 3, 3, 3], "B2"))).toBe("1.2");
    expect(lead(await withBands([5, 5, 3, 3], "B2"))).toBe("2");
    expect(lead(await withBands([3, 3, 3, 3], "B2"), "3-3-5-5")).toBe("1.1");
    expect(mockQuickWinsOf(await withBands([3, 3, 3, 3], "B2")).reach).toBe(5);
  });
  it("a B1 student is not sent to a fifth point in Part 1.2 while Part 2 is open at B1", async () => {
    expect(lead(await withBands([5, 4, 1, 2], "B1"))).toBe("2");
  });
  it("no part open at the student's level: a mistake that gains a point leads, then the part furthest below the plan", async () => {
    expect(lead(await withBands([5, 4, 2, 2], "B1", [0, 0, 0, 1]))).toBe("3");
    expect(lead(await withBands([5, 4, 2, 2], "B1"))).toBe("2");
    expect(lead(await withBands([5, 4, 2, 2], "B1"), "5-4-2-4")).toBe("3");
    expect(mockQuickWinsOf(await withBands([5, 4, 2, 2], "B1")).reach).toBeNull();
  });
  it("a gross mistake that costs points comes before the easiest part (Umid, 29 Dec)", async () => {
    const skipped = async (bands: [number, number, number, number], gain: number, cap: "questions" | "language" = "questions") => {
      const parts = await withBands(bands, "B2");
      return parts.map((p): MockPartSource => {
        const e = p.explanation!;
        const quickWins = p.part === "2" ? [{ id: "QW-2-MISSQ", part: "2", text: "Siz 3-savolni tashlab ketdingiz. Ball tushadi.", quote: null, question: 3, gain, cap, source: "data" } as const] : [];
        return { ...p, explanation: { ...e, quickWins } };
      });
    };
    // Part 1.1 is open too (4 of 5), but only its language holds it: the skipped question in Part 2 leads.
    expect(lead(await skipped([4, 5, 3, 3], 1))).toBe("2");
    expect(mockQuickWinsOf(await skipped([4, 5, 3, 3], 1))).toMatchObject({ easy: true, reach: 4 });
    // Never "your level allows 4" beside a promise of more.
    expect(mockQuickWinsOf(await skipped([4, 5, 3, 3], 2)).reach).toBeNull();
    // It costs nothing at this level, or it is language: the easiest part leads, as before.
    expect(lead(await skipped([4, 5, 3, 3], 0))).toBe("1.1");
    expect(lead(await skipped([4, 5, 3, 3], 1, "language"))).toBe("1.1");
  });
  it("an answer scored 0 for what was said, not for its English, leads", async () => {
    const zero = (parts: MockPartSource[], kind: "questions" | "language") => parts.map((p): MockPartSource => (p.part === "2" ? { ...p, explanation: { ...p.explanation!, analysis: { ...p.explanation!.analysis, band: 0, binding: [{ kind, cap: 0, ifLifted: null }] } } } : p));
    const parts = await withBands([3, 5, 3, 3], "B2");
    expect(lead(zero(parts, "questions"))).toBe("2");
    expect(lead(zero(parts, "language"))).toBe("1.1");
  });
  it("everything on the plan: the easiest part that is not full yet, and nothing when all are full", async () => {
    expect(partToRaise(await withBands([5, 4, 3, 3], "B1"))).toBe("1.2");
    expect(partToRaise(await withBands([5, 5, 5, 6], "C1"))).toBeNull();
  });
});

describe("the student's own score plan (Umid, 28 Dec)", () => {
  const view = async (scorePlan: string | null) => buildMockResultView({ ...(await demoMockResult()), scorePlan });

  it("says what the next point brings, and names the level only when it is a new one", async () => {
    const { advice, total, goal } = await view("5-4-3-3");
    expect(total).toMatchObject({ raw: 13, score: 49, level: "B1", headline: "B2 gacha 1 ball" });
    expect(goal).toEqual({ own: true, score: 54 });
    expect(advice).toMatchObject({ points: 1, result: { score: 51, level: "B2" } });
  });

  it("a goal nobody chose is never called theirs", async () => {
    expect((await view(null)).goal).toEqual({ own: false, score: 54 });
    expect((await view("9-9-9-9")).goal.own).toBe(false); // a damaged plan is no plan
  });

  it("says the goal is reached, or how many points are left inside the same level", () => {
    const line = (bands: [number, number, number, number], scorePlan: string | null) => buildMockResultView({ ...source(four(bands)), scorePlan }).total?.headline ?? null;
    expect(line([5, 4, 3, 3], "5-4-3-3")).toBe("Maqsadingizga yetdingiz");
    expect(line([5, 4, 3, 2], "5-4-3-3")).toBe("Maqsadgacha 1 ball"); // 51, B2 already
    expect(line([5, 4, 3, 2], null)).toBe("Zaxira uchun yana 1 ball");
  });
});
