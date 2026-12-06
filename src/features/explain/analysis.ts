import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { Q8Result } from "@/domain/evaluation/q8/result";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { STRUCTURE_ORDER, type BindingCap, type CapKind, type PartAnalysis } from "./types";

/*
 * Which caps held a stored band. The band is the minimum of the caps (multilevel/band-scoring.ts, q8/band-scoring.ts), so
 * the caps equal to the band are the ones to lift. Pure and browser-safe; reads only the stored `scoring`.
 */

const rank = (kind: CapKind): number => {
  const i = (STRUCTURE_ORDER as readonly CapKind[]).indexOf(kind);
  return i === -1 ? STRUCTURE_ORDER.length : i;
};

function bindingOf(caps: { kind: CapKind; cap: number }[], band: number, bandMax: number): { binding: BindingCap[]; ifAllLifted: number | null } {
  if (band >= bandMax) return { binding: [], ifAllLifted: null };
  const holding = caps.filter((c) => c.cap === band);
  if (holding.length === 0) return { binding: [], ifAllLifted: null };
  const rest = caps.filter((c) => c.cap !== band).map((c) => c.cap);
  const ifAllLifted = Math.min(bandMax, ...rest);
  const binding = holding
    .map((c): BindingCap => {
      // Lifting one cap alone gives the best of every other cap; if another cap holds the same band there is no gain alone.
      const others = caps.filter((o) => o !== c).map((o) => o.cap);
      const alone = Math.min(bandMax, ...others);
      return { kind: c.kind, cap: c.cap, ifLifted: alone > band ? alone : null };
    })
    .sort((a, b) => rank(a.kind) - rank(b.kind));
  return { binding, ifAllLifted: ifAllLifted > band ? ifAllLifted : null };
}

/** A part scored to 0 (too short, memorised, nothing on topic, language at the bottom): one cap, the reason, with no honest ladder. */
function zeroBinding(kind: CapKind): { binding: BindingCap[]; ifAllLifted: number | null } {
  return { binding: [{ kind, cap: 0, ifLifted: null }], ifAllLifted: null };
}

export function analyseMultilevel(result: MultilevelResult, part: ExamPartId): PartAnalysis {
  const s = result.scoring;
  const questionCount = result.assessment.questions.length;
  const caps: PartAnalysis["caps"] = [
    { kind: "questions", cap: s.topic_cap },
    { kind: "language", cap: s.language_cap },
  ];
  let bound: ReturnType<typeof bindingOf>;
  if (s.zero_reason) {
    const language = s.zero_reason === "below_A1" || s.zero_reason === "below_A2" || s.zero_reason === "below_B1";
    bound = zeroBinding(language ? "language" : "questions");
  } else {
    bound = bindingOf(caps, s.band, s.band_max);
  }
  return {
    part,
    band: s.band,
    bandMax: s.band_max,
    target: s.target_band,
    meetsTarget: s.meets_target,
    provisional: s.provisional,
    caps,
    ...bound,
    facts: { onTopic: s.on_topic_count, questionCount, languageLevel: s.language_level },
  };
}

export function analyseQ8(result: Q8Result): PartAnalysis {
  const s = result.scoring;
  const caps: PartAnalysis["caps"] = [
    { kind: "coverage", cap: s.coverage_cap },
    { kind: "prompt_reading", cap: s.dependence_cap },
    { kind: "language", cap: s.language_cap },
  ];
  let bound: ReturnType<typeof bindingOf>;
  if (s.zero_reason) {
    bound = zeroBinding(s.zero_reason === "below_B1" ? "language" : s.zero_reason === "no_point_addressed" ? "coverage" : "prompt_reading");
  } else {
    bound = bindingOf(caps, s.band, s.band_max);
  }
  return {
    part: "3",
    band: s.band,
    bandMax: s.band_max,
    target: s.target_band,
    meetsTarget: s.meets_target,
    provisional: s.provisional,
    caps,
    ...bound,
    facts: { languageLevel: s.language_level, sides: { for: s.sides.for.covered, against: s.sides.against.covered }, dependence: s.dependence },
  };
}

/** The weight a part has in the fastest-gain order: its first binding structure cap (0, 1, 2), or 3 when only language holds it. */
export function gainRank(analysis: Pick<PartAnalysis, "binding">): number {
  return analysis.binding.length === 0 ? STRUCTURE_ORDER.length + 1 : Math.min(...analysis.binding.map((b) => rank(b.kind)));
}
