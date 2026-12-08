import type { MultilevelResult } from "../../src/domain/evaluation/multilevel/result";
import type { Q8Result } from "../../src/domain/evaluation/q8/result";
import { explainMultilevel, explainQ8 } from "../../src/features/explain/explain";
import { courseSteps } from "../../src/features/explain/lesson-rule";
import type { ExamPartId } from "../../src/domain/speaking/exam-part";
import type { GoldenFixture } from "../../src/features/review/golden";
import { SHORTCUTS } from "../../src/features/shortcuts/registry";
import type { ShortcutView } from "../../src/features/shortcuts";
import { LIVE_36_FLASH_FIXTURES } from "../fixtures/live-3.6-flash";

/*
 * A fixture holds no student text, so the stored result is REBUILT from its facts on a template result: the caps, statuses,
 * dependence level and repeated error-pattern names come from the fixture, every sentence is a placeholder. explain's choice
 * of reason and lesson reads only those facts (the text only decorates the quotes), so this is the same decision the app makes.
 */
const stubViews = (ids: readonly string[]): ShortcutView[] =>
  ids.map((id) => {
    const spec = SHORTCUTS.find((s) => s.id === id);
    if (!spec) throw new Error(`unknown shortcut ${id}`);
    return { id, lesson: { step: spec.lesson.step, title: spec.lesson.step } } as unknown as ShortcutView;
  });

const errorsOf = (patterns: GoldenFixture["facts"]["errorPatterns"]) => ({
  errors: patterns.flatMap((p) => Array.from({ length: p.count }, () => ({ quote: "x", correction: "y", type: p.type, pattern: p.name }))),
  error_patterns: patterns.map((p) => ({ name: p.name, type: p.type, rule: "r", how_to_fix: "f" })),
});

/** What the explanation needs besides the result: the course finished (a fixture keeps no progress) and the stored codes (no text). */
function contextOf(fixture: GoldenFixture) {
  const part: ExamPartId = fixture.part;
  return {
    done: Object.fromEntries(courseSteps(part).map((step) => [step, true])),
    quickWins: { quickWins: (fixture.facts.quickWins ?? []).map((id) => ({ id, quote: "x" })), weaknesses: fixture.facts.weaknesses ?? [] },
  };
}

export async function recommendedLesson(fixture: GoldenFixture): Promise<{ step: string; kind: string } | null> {
  const { facts } = fixture;
  if (facts.kind === "q8") {
    const { part3DemoEvaluation } = await import("../../src/server/demo/part3-demo");
    const { DEMO_PART3_KEY } = await import("../../src/server/demo/demo-mock");
    const result = structuredClone((await part3DemoEvaluation(DEMO_PART3_KEY))!.result) as Q8Result;
    Object.assign(result, { retry_focus: [] });
    result.scoring = facts.scoring as unknown as Q8Result["scoring"];
    result.overlap.copied_spans = [];
    const a = result.assessment;
    for (const p of a.points) {
      const f = facts.points?.find((x) => x.id === p.id);
      Object.assign(p, { status: f?.status ?? "not_addressed", rebutted: f?.rebutted ?? false, evidence: "", development_evidence: "", model_answer: "", note: "" });
    }
    Object.assign(a.prompt_dependence, { level: facts.dependence ?? "own_development", evidence: [], note: "" });
    Object.assign(a, errorsOf(facts.errorPatterns), { strengths: [] });
    const explanation = explainQ8(result, stubViews(fixture.shortcuts), contextOf(fixture));
    const lesson = explanation.lessons[0];
    return explanation.reasons[0] && lesson ? { step: lesson.step, kind: lesson.kind } : null;
  }
  const result = structuredClone(LIVE_36_FLASH_FIXTURES["A2-b1-all-three"].runs[0].evaluation.result) as MultilevelResult;
  result.scoring = facts.scoring as unknown as MultilevelResult["scoring"];
  Object.assign(result, { retry_focus: [] });
  const a = result.assessment;
  a.questions = (facts.questions ?? []).map((q) => ({ id: q.id, status: q.status, evidence: "", note: "", model_answer: "" })) as unknown as typeof a.questions;
  Object.assign(a, errorsOf(facts.errorPatterns), { strengths: [] });
  const explanation = explainMultilevel(result, fixture.part, stubViews(fixture.shortcuts), contextOf(fixture));
  const lesson = explanation.lessons[0];
  return explanation.reasons[0] && lesson ? { step: lesson.step, kind: lesson.kind } : null;
}
