import { LEVEL_UP_COPY, levelStep, quickWinSay } from "./level-up";
import { teacherReportOf } from "./teacher-report";
import { describe, expect, it } from "vitest";
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { Q8Result } from "@/domain/evaluation/q8/result";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { pointsToNextLevel } from "@/domain/speaking/speaking-score";
import { LIVE_36_FLASH_FIXTURES } from "../../../test/fixtures/live-3.6-flash";
import { analyseMultilevel, analyseQ8 } from "./analysis";
import { PRACTICE_LESSON, courseSteps, lessonsFor, lessonTitle } from "./lesson-rule";
import { explainMultilevel, explainQ8, withoutPointCodes } from "./explain";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ExplanationCard } from "./ExplanationCard";
import { QUICK_WIN_TEXT, QUICK_WIN_UI } from "./quick-win-copy";
import { detectQuickWins, pickMockQuickWin, type StoredQuickWins } from "./quick-wins";
import { mockQuickWinsOf } from "../mock-result/view-model";
import type { MockPartSource } from "../mock-result/part-source";
import { buildPlan, orderWeakParts, type PlanPartInput } from "./plan";

/** A real saved result (Part 2 shape), with the caps set directly: the band is their minimum, as the scorer makes it. */
function ml(over: { topicCap?: number; languageCap?: number; band?: number; target?: number; statuses?: string[]; evidence?: string[]; errors?: MultilevelResult["assessment"]["errors"]; patterns?: MultilevelResult["assessment"]["error_patterns"]; level?: string; onTopic?: number } = {}): MultilevelResult {
  const r = structuredClone(LIVE_36_FLASH_FIXTURES["A2-b1-all-three"].runs[0].evaluation.result) as MultilevelResult;
  r.assessment.questions.forEach((q, i) => {
    (q as { status: string }).status = over.statuses?.[i] ?? "on_topic";
    q.evidence = over.evidence?.[i] ?? "";
  });
  const topicCap = over.topicCap ?? 5;
  const languageCap = over.languageCap ?? 5;
  const band = over.band ?? Math.min(topicCap, languageCap);
  Object.assign(r.scoring, { topic_cap: topicCap, language_cap: languageCap, band, band_max: 5, target_band: over.target ?? 4, meets_target: band >= (over.target ?? 4), zero_reason: null, on_topic_count: over.onTopic ?? 3 });
  if (over.level) (r.scoring as { language_level: string }).language_level = over.level;
  r.assessment.errors = over.errors ?? [];
  r.assessment.error_patterns = over.patterns ?? [];
  r.assessment.strengths = [{ feature: "fluency", quote: "I could not believe my eyes", note: "Natural phrase." }];
  return r;
}

/** A Part 3 result with the three caps set directly. */
async function q8(over: { coverageCap?: number; dependenceCap?: number; languageCap?: number; target?: number } = {}): Promise<Q8Result> {
  const { part3DemoEvaluation } = await import("@/server/demo/part3-demo");
  const { DEMO_PART3_KEY } = await import("@/server/demo/demo-mock");
  const r = structuredClone((await part3DemoEvaluation(DEMO_PART3_KEY))!.result) as Q8Result;
  const coverageCap = over.coverageCap ?? 6;
  const dependenceCap = over.dependenceCap ?? 6;
  const languageCap = over.languageCap ?? 6;
  const band = Math.min(coverageCap, dependenceCap, languageCap);
  Object.assign(r.scoring, { coverage_cap: coverageCap, dependence_cap: dependenceCap, language_cap: languageCap, band, band_max: 6, target_band: over.target ?? 5, meets_target: band >= (over.target ?? 5), zero_reason: null });
  return r;
}

const articleA = { quote: "I have car", correction: "I have a car", type: "grammar" as const, pattern: "Missing article" };
const articleB = { quote: "She is teacher", correction: "She is a teacher", type: "grammar" as const, pattern: "Missing article" };
const oneOff = { quote: "he go home", correction: "he goes home", type: "grammar" as const, pattern: "" };
const articlePattern = { name: "Missing article", type: "grammar" as const, rule: "Use 'a' before a singular noun.", how_to_fix: "Check every noun for a / the." };

describe("caps: what held the band, and the ladder without it", () => {
  it("Part 2: the topic cap holds the band; without it the language cap decides", () => {
    const a = analyseMultilevel(ml({ topicCap: 2, languageCap: 4, statuses: ["on_topic", "missing", "missing"], onTopic: 1 }), "2");
    expect(a.band).toBe(2);
    expect(a.binding).toEqual([{ kind: "questions", cap: 2, ifLifted: 4 }]);
    expect(a.ifAllLifted).toBe(4);
  });

  it("Part 2: the language cap holds the band; without it the topic cap decides", () => {
    const a = analyseMultilevel(ml({ topicCap: 5, languageCap: 2, level: "B1" }), "2");
    expect(a.binding).toEqual([{ kind: "language", cap: 2, ifLifted: 5 }]);
  });

  it("Part 2: both caps equal → both bind, lifting one alone gains nothing, lifting both gives the maximum", () => {
    const a = analyseMultilevel(ml({ topicCap: 3, languageCap: 3 }), "2");
    expect(a.binding.map((b) => [b.kind, b.ifLifted])).toEqual([["questions", null], ["language", null]]);
    expect(a.ifAllLifted).toBe(5);
    const e = explainMultilevel(ml({ topicCap: 3, languageCap: 3, statuses: ["on_topic", "on_topic", "missing"], onTopic: 2 }), "2");
    expect(e.ladder?.without).toBe(5);
  });

  it("Part 3: coverage, prompt reading and language each bind alone; the next cap is the ladder", async () => {
    expect(analyseQ8(await q8({ coverageCap: 3 })).binding).toEqual([{ kind: "coverage", cap: 3, ifLifted: 6 }]);
    expect(analyseQ8(await q8({ dependenceCap: 2, languageCap: 4 })).binding).toEqual([{ kind: "prompt_reading", cap: 2, ifLifted: 4 }]);
    expect(analyseQ8(await q8({ languageCap: 3, coverageCap: 5 })).binding).toEqual([{ kind: "language", cap: 3, ifLifted: 5 }]);
  });

  it("the ladder line is a rule, with the band without the cap; none at the top band", async () => {
    const e = explainQ8(await q8({ dependenceCap: 2, languageCap: 4 }));
    expect(e.title).toEqual({ band: 2, above: 5 });
    expect(e.ladder?.without).toBe(4);
    const top = explainMultilevel(ml({ topicCap: 5, languageCap: 5, target: 4 }), "2");
    expect(top.title).toBeNull();
    expect(top.reasons).toEqual([]);
    expect(top.ladder).toBeNull();
  });
});

describe("reasons: at most two, with the student's own words, one fix and a lesson", () => {
  it("a missed question: its rule, the student's quote, the model answer behind a tap, the part's question lesson", () => {
    const r = ml({ topicCap: 2, languageCap: 4, statuses: ["on_topic", "off_topic", "missing"], evidence: ["", "I like football a lot", ""], onTopic: 1 });
    r.assessment.questions[1].model_answer = "I think teachers should help students.";
    const e = explainMultilevel(r, "2");
    expect(e.reasons).toHaveLength(1);
    expect(e.reasons[0]).toMatchObject({ kind: "questions", ifLifted: 4, quote: { text: "I like football a lot" }, modelAnswer: "I think teachers should help students." });
    expect(e.reasons[0].rule).toContain("3 ta savoldan 1 tasiga");
    expect(e.reasons[0].lesson.step).toBe("part-2-lesson-4"); // 21 Dec: the lesson for the missed question (Q2), course finished or not
    const finishedCourse = { done: Object.fromEntries(courseSteps("2").map((step) => [step, 1])) };
    const after = explainMultilevel(r, "2", [], finishedCourse);
    expect(after.quickWins.map((q) => q.id)).toEqual(["QW-2-MISSQ", "QW-2-MISSQ"]);
    expect(after.lessons).toEqual([expect.objectContaining({ step: "part-2-lesson-4", kind: "exact" })]);
    expect(e.strengths).toEqual([{ feature: "fluency", quote: "I could not believe my eyes", note: "Natural phrase." }]);
  });

  it("a language reason comes from a repeated error pattern, never from a one-off error", () => {
    const e = explainMultilevel(ml({ topicCap: 5, languageCap: 1, level: "A2", errors: [oneOff, articleA, articleB], patterns: [articlePattern] }), "2");
    expect(e.reasons[0].kind).toBe("language");
    expect(e.reasons[0].quote?.text).toBe("I have car");
    expect(e.reasons[0].fix).toBe("Check every noun for a / the.");
    expect(JSON.stringify(e.reasons)).not.toContain("he go home");
  });

  it("a level with a next step gives the step's line, the same as the first card, not the repeated mistake", () => {
    const e = explainMultilevel(ml({ topicCap: 5, languageCap: 2, level: "B1", errors: [articleA, articleB], patterns: [articlePattern] }), "2");
    expect(e.reasons[0]).toMatchObject({ kind: "language", quote: null, fix: LEVEL_UP_COPY.action("B2") });
  });

  it("with only one-off errors the language reason has no error quote and no error-based fix", () => {
    const single = explainMultilevel(ml({ topicCap: 5, languageCap: 2, level: "B1", errors: [oneOff, articleA], patterns: [articlePattern] }), "2");
    expect(single.reasons[0].quote).toBeNull();
    expect(JSON.stringify(single.reasons)).not.toContain("he go home");
    expect(JSON.stringify(single.reasons)).not.toContain("I have car");
    expect(single.reasons[0].lesson.step).toBe("part-2-lesson-1"); // course not finished: its first unfinished lesson
  });

  it("Part 3 reading the prompts: the copied words are the quote, the own-words lesson opens", async () => {
    const r = await q8({ dependenceCap: 2 });
    r.overlap.copied_spans = ["cars are fast and cheap"];
    r.assessment.prompt_dependence.evidence = [];
    const e = explainQ8(r);
    expect(e.reasons[0]).toMatchObject({ kind: "prompt_reading", quote: { text: "cars are fast and cheap" }, lesson: { step: "part-3-lesson-1" } });
  });

  it("at most two reasons, structure caps before language", async () => {
    const e = explainQ8(await q8({ coverageCap: 3, dependenceCap: 3, languageCap: 3 }));
    expect(e.reasons.map((r) => r.kind)).toEqual(["coverage", "prompt_reading"]);
  });
});

describe("the plan: fastest-gain order", () => {
  const input = (part: ExamPartId, explanation: PlanPartInput["explanation"]): PlanPartInput => ({ part, explanation, detailHref: `/result/${part}` });

  it("P1.1 = 4, P1.2 = 4 are good; Part 3 (reads prompts) comes before Part 2 (language)", async () => {
    const p11 = explainMultilevel(ml({ band: 4, target: 4 }), "1.1");
    const p12 = explainMultilevel(ml({ band: 4, target: 3 }), "1.2");
    const p2 = explainMultilevel(ml({ topicCap: 5, languageCap: 2, level: "B1", target: 4 }), "2");
    const p3 = explainQ8(await q8({ dependenceCap: 2, target: 5 }));
    const plan = buildPlan([input("1.1", p11), input("1.2", p12), input("2", p2), input("3", p3)], { "1.1": 4, "1.2": 4, "2": 2, "3": 2 });
    expect(plan.good.map((g) => g.part)).toEqual(["1.1", "1.2"]);
    expect(plan.steps.map((s) => s.part)).toEqual(["3", "2"]);
    expect(plan.steps[0]).toMatchObject({ band: 2, possible: 6, lessonsHref: "/learn/part-3" });
    expect(plan.steps.every((s) => s.lesson.step.length > 0)).toBe(true);
    expect(plan.steps[0].reason?.kind).toBe("prompt_reading");
    // 4 + 4 + 2 + 2 = 12 → 46 points → B1; B2 starts at 51 = raw 14.
    expect(plan.next).toEqual({ level: "B2", points: 2 });
  });

  it("structure caps first in any part: questions, then coverage, then prompt reading; then language by the lowest target", async () => {
    const q = explainMultilevel(ml({ topicCap: 2, languageCap: 4, statuses: ["on_topic", "missing", "missing"], onTopic: 1, target: 3 }), "1.2");
    const cov = explainQ8(await q8({ coverageCap: 3, target: 5 }));
    const read = explainQ8(await q8({ dependenceCap: 3, target: 5 }));
    const lang1 = explainMultilevel(ml({ topicCap: 5, languageCap: 2, target: 4 }), "2");
    const lang2 = explainMultilevel(ml({ topicCap: 5, languageCap: 2, target: 3 }), "1.1");
    const ordered = orderWeakParts([
      { part: "2" as ExamPartId, explanation: lang1 },
      { part: "3" as ExamPartId, explanation: read },
      { part: "1.1" as ExamPartId, explanation: lang2 },
      { part: "1.2" as ExamPartId, explanation: q },
    ]);
    expect(ordered.map((o) => o.part)).toEqual(["1.2", "3", "1.1", "2"]);
    const two = orderWeakParts([
      { part: "3" as ExamPartId, explanation: read },
      { part: "3" as ExamPartId, explanation: cov },
    ]);
    expect(two.map((o) => o.explanation)).toEqual([cov, read]);
  });

  it("every weak part has a lesson, even when no shortcut fires; no weak part when all meet the target", () => {
    const weak = explainMultilevel(ml({ topicCap: 5, languageCap: 2, target: 4 }), "1.1");
    expect(weak.reasons[0].shortcut).toBeNull();
    expect(weak.reasons[0].lesson.step).toBe("part-1-1-lesson-1");
    const good = explainMultilevel(ml({ band: 4, target: 4 }), "2");
    expect(buildPlan([input("2", good)], {}).steps).toEqual([]);
  });

  it("parts that are not scored take no place; no 'next level' until all four parts have a band", () => {
    const plan = buildPlan([input("1.1", null), input("2", explainMultilevel(ml({ band: 2, languageCap: 2 }), "2"))], { "1.1": null, "2": 2 });
    expect(plan.steps.map((s) => s.part)).toEqual(["2"]);
    expect(plan.next).toBeNull();
  });
});

describe("raw points to the next level, from the official table", () => {
  it("counts whole points to the first raw total whose score reaches the next level", () => {
    expect(pointsToNextLevel(10)).toEqual({ level: "B2", points: 4 }); // raw 10 = 40 (B1); B2 needs 51 = raw 14
    expect(pointsToNextLevel(14)).toEqual({ level: "C1", points: 5 }); // 51 (B2); C1 needs 65 = raw 18.5
    expect(pointsToNextLevel(5)).toEqual({ level: "B1", points: 4 }); // 26 (below B1); B1 needs 38 = raw 9
    expect(pointsToNextLevel(21)).toBeNull();
    expect(pointsToNextLevel(18)).toEqual({ level: "C1", points: 1 }); // 64 is B2, one point short of 65 (at least 1)
  });
});

describe("student copy (Umid, 6 Dec, 360px review)", () => {
  it("a coverage reason shows the counts per side, not a quote of a good sentence", async () => {
    const r = await q8({ coverageCap: 3 });
    r.scoring.sides = { for: { ...r.scoring.sides.for, covered: 2 }, against: { ...r.scoring.sides.against, covered: 0 } };
    const reason = explainQ8(r).reasons[0];
    expect(reason.kind).toBe("coverage");
    expect(reason.counts).toEqual({ for: 2, against: 0 });
    expect(reason.quote).toBeNull();
  });

  it("point codes never reach the student: 'A1 (\"text\")' becomes the text, a bare code falls back to the generic line", () => {
    expect(withoutPointCodes('Avval A1 ("Cars are cheap") ni qo’llab-quvvatlang.')).toBe('Avval "Cars are cheap" ni qo’llab-quvvatlang.');
    expect(withoutPointCodes("F2 uchun sabab ayting.")).toBeNull();
    expect(withoutPointCodes("Hech qanday kod yo’q.")).toBe("Hech qanday kod yo’q.");
  });

  it("the lesson button shows the map's title: '1-dars: Ikki sir'", () => {
    expect(lessonTitle("part-3-lesson-1")).toBe("1-dars: Ikki sir");
    expect(lessonTitle("part-1-1-lesson-2")).toBe("2-dars: Javob formulasi");
  });

  it("lesson rule: the declared lesson first (finished course or not), then the unfinished course, then practice; never another part", () => {
    const none = { quickWins: [], weaknesses: [] } as const;
    expect(lessonsFor("3", {}, none)).toEqual([expect.objectContaining({ step: "part-3-lesson-1", kind: "full" })]);
    // 21 Dec: a student who already does what the exam asks is not sent back to the start of the course.
    expect(lessonsFor("3", {}, { quickWins: ["QW-3-NOOPINION"], weaknesses: [] })).toEqual([expect.objectContaining({ step: "part-3-lesson-2b", kind: "exact" })]);
    expect(lessonsFor("2", {}, { quickWins: ["QW-2-Q3STORY"], weaknesses: [] })).toEqual([expect.objectContaining({ step: "part-2-lesson-5", kind: "exact" })]);
    const done = Object.fromEntries(courseSteps("3").map((step) => [step, 1]));
    expect(lessonsFor("3", done, { quickWins: ["QW-3-NOOPINION"], weaknesses: [] })).toEqual([expect.objectContaining({ step: "part-3-lesson-2b", kind: "exact" })]);
    expect(lessonsFor("3", done, none)).toEqual([expect.objectContaining({ step: PRACTICE_LESSON["3"], kind: "practice" })]);
    const prefix = { "1.1": "part-1-1-", "1.2": "part-1-2-", "2": "part-2-", "3": "part-3-" } as const;
    for (const part of ["1.1", "1.2", "2", "3"] as const) {
      for (const l of lessonsFor(part, {}, none)) expect(l.step.startsWith(prefix[part])).toBe(true);
    }
  });

  it("lesson rule: a missed Part 2 question goes to the lesson that teaches THAT question; 1.1 off-question to the formula", () => {
    const done2 = Object.fromEntries(courseSteps("2").map((step) => [step, 1]));
    const missed = (n?: number) => lessonsFor("2", done2, { quickWins: ["QW-2-MISSQ"], weaknesses: [], ...(n ? { questions: { "QW-2-MISSQ": n } } : {}) })[0]?.step;
    expect(missed(1)).toBe("part-2-lesson-2");
    expect(missed(2)).toBe("part-2-lesson-4");
    expect(missed(3)).toBe("part-2-lesson-5");
    expect(missed()).toBe("part-2-lesson-1");
    const done11 = Object.fromEntries(courseSteps("1.1").map((step) => [step, 1]));
    expect(lessonsFor("1.1", done11, { quickWins: ["QW-11-OFFQ"], weaknesses: [] })).toEqual([expect.objectContaining({ step: "part-1-1-lesson-2", kind: "exact" })]);
  });
});

describe("quick wins (docs/quick-wins.md)", () => {
  const finished = (part: ExamPartId) => ({ done: Object.fromEntries(courseSteps(part).map((step) => [step, 1])) });
  const missed = () => ml({ topicCap: 2, languageCap: 4, statuses: ["on_topic", "off_topic", "missing"], evidence: ["", "I like football a lot", ""], onTopic: 1 });

  it("Part 2: a question not answered is a quick win read from data, with the student's words where there are some", () => {
    const e = explainMultilevel(missed(), "2");
    expect(e.quickWins.map((q) => [q.id, q.question, q.source])).toEqual([["QW-2-MISSQ", 2, "data"], ["QW-2-MISSQ", 3, "data"]]);
    expect(e.quickWins[0].quote).toBe("I like football a lot");
    expect(e.quickWins[1].quote).toBeNull();
    expect(e.quickWins[0].text).toBe(QUICK_WIN_TEXT["QW-2-MISSQ"].replace("{n}", "2"));
  });

  it("the model's quick wins are added from what is stored; 'time ran out on Q3' stands in for 'question 3 missed'", () => {
    const stored: StoredQuickWins = { quickWins: [{ id: "QW-2-NOQ3TIME", quote: "I followed his advice." }], weaknesses: ["fluency"] };
    const e = explainMultilevel(missed(), "2", [], { quickWins: stored });
    expect(e.quickWins.map((q) => [q.id, q.question])).toEqual([["QW-2-MISSQ", 2], ["QW-2-NOQ3TIME", null]]);
    expect(e.quickWins.find((q) => q.id === "QW-2-NOQ3TIME")?.source).toBe("ai");
  });

  it("a stored id of another part, or one read from data, is ignored", () => {
    const stored: StoredQuickWins = { quickWins: [{ id: "QW-11-SHORT", quote: "x" }, { id: "QW-2-MISSQ", quote: "x", question: 1 }], weaknesses: [] };
    expect(explainMultilevel(ml({}), "2", [], { quickWins: stored }).quickWins).toEqual([]);
  });

  it("Part 3: sides below two points and a read-aloud answer are found from data", async () => {
    const r = await q8({ coverageCap: 2, dependenceCap: 2 });
    Object.assign(r.scoring, { dependence: "heavily_dependent", sides: { for: { covered: 2, total: 3 }, against: { covered: 0, total: 3 } } });
    const ids = explainQ8(r, []).quickWins.map((q) => q.id);
    expect(ids).toContain("QW-3-SIDES");
    expect(ids).toContain("QW-3-READ");
  });

  it("no quick wins when the answer meets every requirement", () => {
    expect(explainMultilevel(ml({}), "2").quickWins).toEqual([]);
  });

  it("an answer to all three questions never says 'N ta savoldan N tasiga' (no contradiction), and has no rule line", () => {
    const e = explainMultilevel(ml({ topicCap: 3, languageCap: 5, statuses: ["on_topic", "on_topic", "on_topic"], onTopic: 3 }), "2");
    for (const reason of e.reasons) {
      expect(reason.rule ?? "").not.toMatch(/3 ta savoldan 3 tasiga/);
      if (reason.kind === "questions") expect(reason.rule).toBeNull();
    }
  });

  it("the quick win with the biggest point gain comes first; the mock picks one across parts, structure before language on a tie", () => {
    const e = explainMultilevel(missed(), "2");
    const gains = e.quickWins.map((q) => q.gain);
    expect(gains).toEqual([...gains].sort((a, b) => b - a));
    const one = pickMockQuickWin([{ part: "1.1", quickWins: [] }, { part: "2", quickWins: e.quickWins }]);
    expect(one?.part).toBe("2");
    expect(pickMockQuickWin([{ part: "2", quickWins: [] }])).toBeNull();
  });

  const parts = (e2: ReturnType<typeof explainMultilevel>): MockPartSource[] =>
    [{ part: "2", attemptId: "a", taskTitle: "t", state: "scored", reason: null, band: { band: 2, label: "x", bandMax: 5, targetBand: 4 }, detailHref: "/r", fix: null, teacher: null, explanation: e2 } as unknown as MockPartSource];

  it("the mock page shows ONE quick win and ONE lesson, chosen separately, and counts the rest", () => {
    const view = mockQuickWinsOf(parts(explainMultilevel(missed(), "2", [], finished("2"))));
    expect(view.quickWin?.quickWin.id).toBe("QW-2-MISSQ");
    expect(view.lesson?.lesson.step).toBe("part-2-lesson-4"); // the first missed question is Q2 → 4-dars (Javob oxiri)
    expect(view.lesson?.lesson.kind).toBe("exact");
    expect(view.moreCount).toBe(1);
    expect(view.moreText).toBe(QUICK_WIN_UI.more.replace("{n}", "1"));
    const fresh = mockQuickWinsOf(parts(explainMultilevel(missed(), "2")));
    expect(fresh.lesson?.lesson).toMatchObject({ step: "part-2-lesson-4", kind: "exact" }); // 21 Dec: the exact lesson even with the course unfinished
    expect(mockQuickWinsOf(parts(explainMultilevel(ml({}), "2"))).quickWin).toBeNull();
  });

  it("the part page: the main problem open, at most 2 more collapsed; with no quick win, what is missing for the next score", () => {
    const many = explainMultilevel(missed(), "2", [], finished("2"));
    const five = Array.from({ length: 5 }, (_, i) => ({ ...many.quickWins[0], question: i + 1, quote: `quote ${i + 1}` }));
    const html = renderToStaticMarkup(createElement(ExplanationCard, { explanation: { ...many, quickWins: five }, quickWins: true }));
    expect(html.match(/quote \d/g)).toEqual(["quote 1"]); // the others' quotes open on a tap
    expect(html.match(/data-report-item=/g)).toHaveLength(2);
    const lang = explainMultilevel(ml({ topicCap: 5, languageCap: 3 }), "2", [], finished("2"));
    const empty = renderToStaticMarkup(createElement(ExplanationCard, { explanation: { ...lang, quickWins: [] }, quickWins: true }));
    expect(empty).toContain("ballgacha bitta narsa yetishmayapti");
    expect(empty).not.toContain(QUICK_WIN_UI.none); // "you did everything" above "one thing is missing" (Umid, 26 Dec)
  });

  it("detectQuickWins is pure over its input (same input, same answer)", () => {
    const e = explainMultilevel(missed(), "2");
    expect(detectQuickWins({ part: "2", analysis: e.analysis, ml: missed() })).toEqual(detectQuickWins({ part: "2", analysis: e.analysis, ml: missed() }));
  });
});

describe("one level at a time (Umid, 27 Dec)", () => {
  const part3 = async (level: string, languageCap: number, quickWins: StoredQuickWins["quickWins"] = []) => {
    const r = await q8({ languageCap });
    (r.scoring as { language_level: string }).language_level = level;
    return teacherReportOf(explainQ8(r, [], { quickWins: { quickWins, weaknesses: [] } }))!;
  };

  it("Part 3: a B1 answer aims at 4 with B2 sentences, a B2 answer at 5 with C1 ones", async () => {
    const b1 = await part3("B1", 2);
    expect(b1.score).toMatchObject({ band: 2, next: 4 });
    expect(b1.main.say).toEqual(levelStep("3", "B1")!.say);
    expect(b1.missing!.text).toContain("B2 darajadagi");
    const b2 = await part3("B2", 4);
    expect(b2.score.next).toBe(5);
    expect(b2.main.say).toEqual(levelStep("3", "B2")!.say);
  });

  it("a B1 answer with no opinion gets the simple closing sentence, a B2 one the C1 sentence", () => {
    expect(quickWinSay("QW-3-NOOPINION", "B1")!.pattern).toBe("In my opinion, …, because …");
    expect(quickWinSay("QW-3-NOOPINION", "B2")!.pattern).toMatch(/^Taking everything into account/);
  });

  it("Part 2: a B1 answer never gets the C1 sentences", () => {
    const report = teacherReportOf(explainMultilevel(ml({ languageCap: 2, level: "B1", target: 3 }), "2"))!;
    expect(report.score.next).toBeLessThanOrEqual(4);
    expect(report.main.say).toEqual(levelStep("2", "B1")!.say);
  });
});

describe("no needless advice (Umid, 29 Dec)", () => {
  type Status = MultilevelResult["assessment"]["questions"][number]["status"];
  const REASON_ID = "QW-11-NOREASON" as const;
  const part11 = (statuses: Status[], evidence: string[]) => {
    const r = structuredClone(ml({ onTopic: statuses.filter((s) => s === "on_topic").length, languageCap: 5, level: "above_A2", target: 5 }));
    r.assessment.questions = r.assessment.questions.map((q, i) => ({ ...q, status: statuses[i], evidence: evidence[i] }));
    // The model says "no reason" every time: only the scoring's own data decides whether the student hears it.
    return explainMultilevel(r, "1.1", [], { quickWins: { quickWins: [{ id: REASON_ID, quote: "It is big." }], weaknesses: [] }, transcript: evidence.join(" ") }).quickWins.map((q) => [q.id, q.question]);
  };
  const full = "I like it because it is quiet. For example, I read there.";

  it("answers with a reason and an example are never told to add them", () => {
    expect(part11(["on_topic", "on_topic", "on_topic"], [full, full, full])).toEqual([]);
    expect(part11(["on_topic", "on_topic", "minimal"], [full, full, full])).toEqual([]);
  });
  it("a question answered too briefly gets it, with that answer quoted", () => {
    expect(part11(["on_topic", "minimal", "on_topic"], [full, "It is big.", full])).toEqual([[REASON_ID, 2]]);
  });
  it("a skipped question is called skipped, not short", () => {
    expect(part11(["on_topic", "on_topic", "missing"], [full, full, ""])).toEqual([["QW-2-MISSQ", 3]]);
  });
});
