import { describe, expect, it } from "vitest";
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { Q8Result } from "@/domain/evaluation/q8/result";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { pointsToNextLevel } from "@/domain/speaking/speaking-score";
import { LIVE_36_FLASH_FIXTURES } from "../../../test/fixtures/live-3.6-flash";
import { analyseMultilevel, analyseQ8 } from "./analysis";
import { capLesson } from "./cap-lessons";
import { explainMultilevel, explainQ8, withoutPointCodes } from "./explain";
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
    expect(e.reasons[0].lesson.step).toBe("part-2-lesson-4"); // question 2 → the lesson that teaches it
    expect(e.strengths).toEqual([{ feature: "fluency", quote: "I could not believe my eyes", note: "Natural phrase." }]);
  });

  it("a language reason comes from a repeated error pattern, never from a one-off error", () => {
    const e = explainMultilevel(ml({ topicCap: 5, languageCap: 2, level: "B1", errors: [oneOff, articleA, articleB], patterns: [articlePattern] }), "2");
    expect(e.reasons[0].kind).toBe("language");
    expect(e.reasons[0].quote?.text).toBe("I have car");
    expect(e.reasons[0].fix).toBe("Check every noun for a / the.");
    expect(JSON.stringify(e.reasons)).not.toContain("he go home");
  });

  it("with only one-off errors the language reason has no error quote and no error-based fix", () => {
    const single = explainMultilevel(ml({ topicCap: 5, languageCap: 2, level: "B1", errors: [oneOff, articleA], patterns: [articlePattern] }), "2");
    expect(single.reasons[0].quote).toBeNull();
    expect(JSON.stringify(single.reasons)).not.toContain("he go home");
    expect(JSON.stringify(single.reasons)).not.toContain("I have car");
    expect(single.reasons[0].lesson.step).toBe("part-2-lesson-3a"); // the key-phrases lesson instead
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
    expect(weak.reasons[0].lesson.step).toBe("part-1-1-lesson-3");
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
    expect(capLesson("3", "prompt_reading").title).toBe("1-dars: Ikki sir");
    expect(capLesson("1.1", "questions").title).toBe("2-dars: Javob formulasi");
    expect(capLesson("2", "language").title).toMatch(/^3-dars: /);
  });
});
