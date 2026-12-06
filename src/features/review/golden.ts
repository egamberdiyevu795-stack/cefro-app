import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { Q8Result } from "@/domain/evaluation/q8/result";
import { isMultilevel, isMultilevelQ8 } from "@/domain/evaluation/stored";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { q3KindOfPrompt } from "@/content/speaking/part2-q3-kind";
import { explainMultilevel, explainQ8 } from "@/features/explain/explain";
import { detectShortcuts } from "@/features/shortcuts";
import { detectFixCards } from "@/features/result/fix-cards";

/** An approved case (evals/golden/*.json, written by `npm run golden:import`). */
export interface GoldenFixture {
  format: string;
  id: string;
  part: ExamPartId;
  transcript: string;
  durationMs: number;
  prompts: string[];
  storedResult: unknown;
  approved: { lesson: string; bandOk: boolean; wrongCap: string | null; note: string | null };
  appAtImport: { lesson: string; binding: string[] };
  /** The owner picked a lesson the app did not recommend at import time: the case is expected to fail until a rule is fixed. */
  knownDisagreement: boolean;
}

/**
 * The lesson the app recommends for a fixture: the same code path as the student's page (detectors -> explain -> the first
 * reason's lesson, a shortcut's or the binding-cap lesson). Null when the stored result is not a known shape or has no reason.
 */
export function recommendedLesson(fixture: Pick<GoldenFixture, "part" | "storedResult" | "transcript" | "durationMs" | "prompts">): { step: string; kind: string } | null {
  const result = fixture.storedResult;
  if (isMultilevelQ8(result as never)) {
    const q8 = result as Q8Result;
    const shortcuts = detectShortcuts({ part: "3", ml: null, q8, transcript: fixture.transcript, durationMs: fixture.durationMs, prompts: [], q3Kind: null });
    const reason = explainQ8(q8, shortcuts).reasons[0];
    return reason ? { step: reason.lesson.step, kind: reason.kind } : null;
  }
  if (isMultilevel(result as never)) {
    const ml = result as MultilevelResult;
    const shortcuts = detectFixCards(ml, fixture.transcript, fixture.durationMs, q3KindOfPrompt(fixture.prompts[2]), fixture.prompts);
    const reason = explainMultilevel(ml, fixture.part, shortcuts).reasons[0];
    return reason ? { step: reason.lesson.step, kind: reason.kind } : null;
  }
  return null;
}
