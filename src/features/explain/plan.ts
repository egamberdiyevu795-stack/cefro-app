import { examPartLabel, type ExamPartId } from "@/domain/speaking/exam-part";
import { pointsToNextLevel, type ScoreLevel } from "@/domain/speaking/speaking-score";
import { gainRank } from "./analysis";
import { partLessonsHref } from "./href";
import type { Explanation, Reason } from "./types";

/*
 * "Sizning rejangiz": the study plan on a full mock result (Umid, 6 Dec). Parts at or above their target band are good (no
 * lesson). Weak parts are listed in the fastest-gain order: a part held by a STRUCTURE cap first (questions answered, then
 * coverage, then prompt reading), then the parts held by language only; inside a group the part with the lowest target
 * band goes first. Pure and browser-safe; reads only the explanations the parts already carry.
 */

export interface PlanPartInput {
  part: ExamPartId;
  /** Null for a part that is not scored (not done, still scoring, no AI band): it takes no place in the plan. */
  explanation: Explanation | null;
  detailHref: string | null;
}

export interface PlanGoodPart {
  part: ExamPartId;
  partLabel: string;
  band: number;
}

export interface PlanStep {
  part: ExamPartId;
  partLabel: string;
  band: number;
  target: number;
  /** The band the rule allows when the quick-fixable cap is lifted: "X -> Y mumkin"; null when language alone holds the band, or no honest number exists. */
  possible: number | null;
  /** The reason that costs the most (the first of the part's reasons); null when the stored result names none. */
  reason: Reason | null;
  /** The lesson of the reason (a shortcut's sheet when it has one). Every weak part has one. */
  lesson: { step: string; title: string };
  lessonsHref: string;
  detailHref: string | null;
}

export interface Plan {
  good: PlanGoodPart[];
  /** In the fastest-gain order. */
  steps: PlanStep[];
  /** Raw points from the official table to the next level ("B2 gacha 4 ball"); null when not all four parts have a band, or at C1. */
  next: { level: ScoreLevel; points: number } | null;
}

/** The fastest-gain order of weak parts: structure caps first, then language; the lowest target band first; exam order last. */
export function orderWeakParts<T extends { explanation: Explanation; part: ExamPartId }>(parts: readonly T[]): T[] {
  const order = ["1.1", "1.2", "2", "3"];
  return [...parts].sort(
    (a, b) =>
      gainRank(a.explanation.analysis) - gainRank(b.explanation.analysis) ||
      a.explanation.analysis.target - b.explanation.analysis.target ||
      order.indexOf(a.part) - order.indexOf(b.part),
  );
}

/**
 * "X -> Y mumkin" only when a quick-fixable cap (questions, coverage, prompt reading) holds the band: the band the part reaches when
 * that cap alone is lifted. Never for language alone (slow to move, so no promise), and never for a gain that also needs language.
 */
export function quickFixBand(e: Pick<Explanation, "analysis">): number | null {
  const gains = e.analysis.binding.filter((b) => b.kind !== "language" && b.ifLifted !== null).map((b) => b.ifLifted as number);
  return gains.length > 0 ? Math.max(...gains) : null;
}

export function buildPlan(parts: readonly PlanPartInput[], bands: Partial<Record<ExamPartId, number | null>>): Plan {
  const scored = parts.filter((p): p is PlanPartInput & { explanation: Explanation } => p.explanation !== null);
  const good = scored.filter((p) => p.explanation.analysis.meetsTarget).map((p) => ({ part: p.part, partLabel: examPartLabel(p.part), band: p.explanation.analysis.band }));
  const weak = orderWeakParts(scored.filter((p) => !p.explanation.analysis.meetsTarget));
  const steps = weak.map((p): PlanStep => {
    const e = p.explanation;
    const reason = e.reasons[0] ?? null;
    return {
      part: p.part,
      partLabel: examPartLabel(p.part),
      band: e.analysis.band,
      target: e.analysis.target,
      possible: quickFixBand(e),
      reason,
      lesson: reason ? reason.lesson : { step: "", title: "" },
      lessonsHref: partLessonsHref(p.part),
      detailHref: p.detailHref,
    };
  });
  const all = (["1.1", "1.2", "2", "3"] as const).map((part) => bands[part]);
  const next = all.every((b): b is number => typeof b === "number") ? pointsToNextLevel(all.reduce((sum, b) => sum + b, 0)) : null;
  return { good, steps, next };
}
