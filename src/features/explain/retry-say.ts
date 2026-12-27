import { isMultilevel, isMultilevelQ8 } from "@/domain/evaluation/stored";
import type { AttemptView } from "@/domain/speaking/attempt";
import { examPartOfResult } from "@/domain/speaking/exam-part";
import { explainMultilevel, explainQ8 } from "./explain";
import type { SayLine } from "./level-up";
import { sayOf, teacherReportOf } from "./teacher-report";

export interface RetrySay {
  say: readonly SayLine[];
  /** Only the language level holds the score, so the sentences ARE the goal; false: a task to do as well ("3-savolga javob bering"). */
  sayIsGoal: boolean;
}

/** The sentences the result page gave to memorise, for the screens of its retry (27 Dec): the same report, read the same way. */
export function retrySayOf(attempt: AttemptView | null | undefined): RetrySay {
  const result = attempt?.evaluation?.result;
  if (!attempt || !result) return { say: [], sayIsGoal: false };
  const ctx = { quickWins: attempt.quickWins ?? null, transcript: attempt.transcript?.text ?? null };
  const part = isMultilevel(result) ? examPartOfResult(result) : null;
  const explanation = isMultilevel(result) ? (part ? explainMultilevel(result, part, [], ctx) : null) : isMultilevelQ8(result) ? explainQ8(result, [], ctx) : null;
  const report = explanation && teacherReportOf(explanation);
  const say = report ? sayOf(report) : [];
  return { say, sayIsGoal: Boolean(report?.levelUp) && say.length > 0 };
}
