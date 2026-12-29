import { repeatedPatterns } from "@/domain/evaluation/error-goal";
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { Q8Result } from "@/domain/evaluation/q8/result";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import type { ShortcutId, ShortcutView } from "@/features/shortcuts";
import { analyseMultilevel, analyseQ8 } from "./analysis";
import { EXPLAIN_COPY } from "./copy";
import { lessonsFor, questionsOf } from "./lesson-rule";
import { LEVEL_UP_COPY, levelStep } from "./level-up";
import { detectQuickWins, parseStoredQuickWins, weaknessesOf } from "./quick-wins";
import type { BindingCap, CapKind, ExplainContext, Explanation, Ladder, PartAnalysis, Reason, Strength } from "./types";

/*
 * The teacher's explanation of a stored result (Umid, 6 Dec): strengths first (the student's own quote), then at most two
 * reasons that cost points, each = the rule from the caps, the student's own words, one fix line and a lesson button, then
 * the ladder line. Pure; reads only the stored result (and the shortcuts the result already found).
 */

export const MAX_REASONS = 2;

/** Which cap a shortcut is about: a shortcut can stand in for a reason of this kind. */
export const SHORTCUT_CAP: Record<ShortcutId, CapKind> = {
  p11_unanswered: "questions",
  p11_first_sentence: "questions",
  p11_language_a2: "language",
  p12_one_picture: "coverage",
  p12_better_words: "language",
  p12_wrong_template: "questions",
  q3_time: "questions",
  q3_story: "questions",
  q1_details: "questions",
  q2_missing: "questions",
  too_short: "questions",
  story_off_card: "questions",
  language_b1: "language",
  p3_one_side: "coverage",
  p3_reads_prompts: "prompt_reading",
  p3_no_intro_conclusion: "coverage",
  p3_against_late: "coverage",
};

const clip = (text: string, max = 140): string => {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};

/** The band asked about and the one above it: the target when below it, else the next band; null at the top. */
function titleOf(a: PartAnalysis): Explanation["title"] {
  if (a.band >= a.bandMax) return null;
  // One level at a time (Umid, 27 Dec): Part 3's target, 5, is C1. A student at B1 or below aims at 4, which is B2.
  const target = a.part === "3" && ["below_B1", "B1"].includes(a.facts.languageLevel ?? "") ? Math.min(a.target, 4) : a.target;
  return { band: a.band, above: a.band < target ? target : Math.min(a.band + 1, a.bandMax) };
}

function ladderOf(a: PartAnalysis): Ladder | null {
  if (a.binding.length === 0) return null;
  if (a.binding.length === 1) {
    const only = a.binding[0];
    return only.ifLifted === null ? null : { text: EXPLAIN_COPY.ladder.one(only.ifLifted), without: only.ifLifted };
  }
  return a.ifAllLifted !== null ? { text: EXPLAIN_COPY.ladder.allLifted(a.ifAllLifted), without: a.ifAllLifted } : { text: EXPLAIN_COPY.ladder.several, without: null };
}

function ruleOf(a: PartAnalysis, cap: BindingCap): string | null {
  if (cap.cap === 0 && a.band === 0) return EXPLAIN_COPY.rule.zero;
  switch (cap.kind) {
    case "questions":
      // "3 ta savoldan 3 tasiga javob berdingiz → ko‘pi bilan 3 ball" contradicts itself: say nothing, the quick win says why.
      if ((a.facts.onTopic ?? 0) >= (a.facts.questionCount ?? 0)) return null;
      return EXPLAIN_COPY.rule.questions(a.facts.onTopic ?? 0, a.facts.questionCount ?? 0, cap.cap);
    case "coverage":
      return EXPLAIN_COPY.rule.coverage(cap.cap);
    case "prompt_reading":
      return EXPLAIN_COPY.rule.prompt_reading(cap.cap);
    case "language":
      return EXPLAIN_COPY.rule.language(a.facts.languageLevel ?? "", cap.cap);
  }
}

function shortcutFor(kind: CapKind, shortcuts: readonly ShortcutView[]): ShortcutView | null {
  return shortcuts.find((s) => SHORTCUT_CAP[s.id] === kind) ?? null;
}

/** A language reason comes from a repeated error pattern only: its first error is the quote, the pattern's own fix is the line. */
function languagePart(assessment: { errors?: MultilevelResult["assessment"]["errors"]; error_patterns?: MultilevelResult["assessment"]["error_patterns"] }): { quote: Reason["quote"]; fix: string | null } {
  const repeated = repeatedPatterns(assessment)[0];
  if (!repeated) return { quote: null, fix: null };
  return { quote: { label: EXPLAIN_COPY.quoteLabels.language, text: repeated.errors[0].quote }, fix: repeated.pattern.how_to_fix?.trim() || repeated.pattern.rule };
}

function strengthsOf(assessment: { strengths: readonly { feature: string; quote: string; note: string }[] }): Strength[] {
  return assessment.strengths.map((s) => ({ feature: s.feature, quote: s.quote, note: s.note }));
}

/**
 * Point codes (F1, A2 …) are for the evaluator, never for the student: a point goes by its text. "A1 ("text")" becomes "text";
 * a line that still holds a code is dropped for the part's own fallback line.
 */
export function withoutPointCodes(line: string): string | null {
  const plain = line.replace(/\b[FA][1-3]\s*\(("[^"]*")\)/g, "$1");
  return /\b[FA][1-3]\b/.test(plain) ? null : plain;
}

function assemble(
  a: PartAnalysis,
  strengths: Strength[],
  build: (cap: BindingCap) => Pick<Reason, "quote" | "fix" | "modelAnswer"> & { question?: number; counts?: Reason["counts"] },
  shortcuts: readonly ShortcutView[],
  source: { ml?: MultilevelResult; q8?: Q8Result },
  ctx: ExplainContext,
): Explanation {
  const storedQuickWins = parseStoredQuickWins(ctx.quickWins);
  const quickWins = detectQuickWins({ part: a.part, analysis: a, ml: source.ml ?? null, q8: source.q8 ?? null, stored: storedQuickWins, transcript: ctx.transcript ?? null });
  // The lesson comes from the lesson rule, never from the cap: a part's lessons are the same wherever they are shown.
  const lessons = lessonsFor(a.part, ctx.done ?? {}, { quickWins: quickWins.map((q) => q.id), weaknesses: weaknessesOf(storedQuickWins), questions: questionsOf(quickWins) });
  // A weak part always gets a reason, so a lesson: when no cap equals the band, the lowest cap (structure before language) stands for it.
  const fallback = [...a.caps].sort((x, y) => x.cap - y.cap)[0];
  const binding: BindingCap[] = a.binding.length > 0 || a.meetsTarget || !fallback ? a.binding : [{ kind: fallback.kind, cap: fallback.cap, ifLifted: null }];
  // Every question answered, yet the questions cap equals the band: it is not why points were lost (it lifts with the language),
  // so it is never a reason of its own. Until 26 Dec it told such students "Har bir savolga javob bering".
  const honest = binding.filter((cap) => !(cap.kind === "questions" && ruleOf(a, cap) === null && binding.length > 1));
  const ladder = honest.length === 1 && binding.length > 1 && a.ifAllLifted !== null ? { text: EXPLAIN_COPY.ladder.one(a.ifAllLifted), without: a.ifAllLifted } : ladderOf(a);
  const reasons: Reason[] = honest.slice(0, MAX_REASONS).map((cap) => {
    // Only the level holds the score: the same line as the card above and Cefro. A repeated mistake is not what the next level asks for.
    const step = cap.kind === "language" ? levelStep(a.part, a.facts.languageLevel) : null;
    const built = step ? { quote: null, fix: LEVEL_UP_COPY.action(step.to), modelAnswer: null } : build(cap);
    const shortcut = shortcutFor(cap.kind, shortcuts);
    return {
      kind: cap.kind,
      rule: ruleOf(a, cap),
      quote: built.quote,
      counts: built.counts ?? null,
      question: built.question ?? null,
      fix: withoutPointCodes(built.fix) ?? EXPLAIN_COPY.fixFallback[cap.kind],
      ifLifted: cap.ifLifted,
      shortcut,
      lesson: shortcut ? shortcut.lesson : { step: lessons[0].step, title: lessons[0].title },
      modelAnswer: built.modelAnswer,
    };
  });
  return { analysis: a, title: titleOf(a), strengths, reasons, ladder, quickWins, lessons, storedQuickWins, transcript: ctx.transcript ?? null };
}

/** Parts 1.1, 1.2 and 2. */
export function explainMultilevel(result: MultilevelResult, part: ExamPartId, shortcuts: readonly ShortcutView[] = [], ctx: ExplainContext = {}): Explanation {
  const a = analyseMultilevel(result, part);
  const { questions } = result.assessment;
  const fix = result.scoring.biggest_fix;
  const uncovered = (q: { status: string }) => q.status === "missing" || q.status === "off_topic" || q.status === "minimal";
  return assemble(
    a,
    strengthsOf(result.assessment),
    (cap) => {
      if (cap.kind === "questions") {
        const preferred = fix.kind === "question_coverage" ? questions.find((q) => q.id === fix.question_id && uncovered(q)) : undefined;
        const q = preferred ?? questions.find(uncovered) ?? questions.find((x) => x.status === "partial");
        const focus = result.retry_focus.find((f) => f.target.kind === "question" && f.target.question_id === q?.id);
        return {
          quote: q && q.evidence.trim() ? { label: EXPLAIN_COPY.quoteLabels.questions, text: clip(q.evidence) } : null,
          fix: focus?.objective ?? EXPLAIN_COPY.fixFallback.questions,
          modelAnswer: q?.model_answer.trim() || null,
          question: q?.id,
        };
      }
      const lang = languagePart(result.assessment);
      return { quote: lang.quote, fix: lang.fix ?? EXPLAIN_COPY.fixFallback.language, modelAnswer: null };
    },
    shortcuts,
    { ml: result },
    ctx,
  );
}

/** Part 3. */
export function explainQ8(result: Q8Result, shortcuts: readonly ShortcutView[] = [], ctx: ExplainContext = {}): Explanation {
  const a = analyseQ8(result);
  const { points, prompt_dependence: dependence } = result.assessment;
  return assemble(
    a,
    strengthsOf(result.assessment),
    (cap) => {
      if (cap.kind === "coverage") {
        const focus = result.retry_focus.find((f) => f.target.kind === "coverage" || f.target.kind === "point");
        const teach = points.find((p) => (p.status === "restated" || p.status === "not_addressed") && p.model_answer.trim());
        return {
          // The counts say why, not a quote of a sentence that was fine.
          quote: null,
          counts: { for: a.facts.sides?.for ?? 0, against: a.facts.sides?.against ?? 0 },
          fix: focus?.objective ?? EXPLAIN_COPY.fixFallback.coverage,
          modelAnswer: teach?.model_answer.trim() || null,
        };
      }
      if (cap.kind === "prompt_reading") {
        const focus = result.retry_focus.find((f) => f.target.kind === "prompt_dependence" || f.target.kind === "own_words");
        const text = dependence.evidence[0] ?? result.overlap.copied_spans[0] ?? "";
        return { quote: text.trim() ? { label: EXPLAIN_COPY.quoteLabels.prompt_reading, text: clip(text) } : null, fix: focus?.objective ?? EXPLAIN_COPY.fixFallback.prompt_reading, modelAnswer: null };
      }
      const lang = languagePart(result.assessment);
      return { quote: lang.quote, fix: lang.fix ?? EXPLAIN_COPY.fixFallback.language, modelAnswer: null };
    },
    shortcuts,
    { q8: result },
    ctx,
  );
}
