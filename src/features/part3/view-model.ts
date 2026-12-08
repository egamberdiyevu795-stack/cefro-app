/**
 * The Part 3 result page's view model: turns a stored Part 3 result (`Q8Result`) into what the page shows. Pure and
 * browser-safe. The page renders only this, so a real Part 3 attempt plugs in later with no UI change.
 */
import { explainQ8 } from "@/features/explain/explain";
import type { ExplainContext } from "@/features/explain/types";
import type { Explanation } from "@/features/explain/types";
import { buildTranscriptFixes, type TranscriptFixesView } from "@/features/result/transcript-fixes";
import { FEATURES, FEATURE_LABELS, type Feature } from "@/domain/evaluation/multilevel/levels";
import { tokenize } from "@/domain/evaluation/multilevel/prompt-overlap";
import { Q8_LEVEL_LABELS, type Q8Level } from "@/domain/evaluation/q8/levels";
import type { PointStatus } from "@/domain/evaluation/q8/model-output";
import { CHOOSE_TWO, EXPLAIN_HEADLINE, OWN_WORDS_HEADLINE, REBUTTAL_HEADLINE, type Q8Result } from "@/domain/evaluation/q8/result";
import { detectShortcuts, type ShortcutView } from "@/features/shortcuts";
import { SIDE_LABELS, pointById, type PointId, type PublicArgumentTask, type Side } from "@/domain/speaking/argument-task";

export type PointVerdict = "developed" | "stated" | "not_used" | "misread";

export interface PointRow {
  id: PointId;
  text: string;
  /** Ticked on the preparation screen. */
  chosen: boolean;
  verdict: PointVerdict;
  verdictLabel: string;
  note: string;
  /** The student's words for it (empty when not used). */
  quote: string;
}

export interface SideView {
  side: Side;
  title: string;
  /** "2 used · 1 developed". */
  summary: string;
  points: PointRow[];
}

export interface FixView {
  label: string;
  quoteKind: "student" | "task";
  quoteLabel: string;
  quote: string;
  adviceLabel: "Buning o’rniga sinang" | "Keyingi qadam";
  tryInstead: string;
  goal: string | null;
  check: string | null;
}

export interface SkillView {
  feature: Feature;
  name: string;
  level: Q8Level | null;
  levelLabel: string;
  previousLevelLabel: string | null;
  quote: string | null;
  note: string | null;
}

export type GoalOutcome = "met" | "partly" | "not_met";

export interface Part3ResultView {
  taskTitle: string;
  statement: string;
  band: number;
  bandLabel: string;
  bandMax: number;
  targetBand: number;
  headline: string;
  targetText: string;
  zeroText: string | null;
  provisional: boolean;
  sides: [SideView, SideView];
  chooseTwo: boolean;
  ownPoints: { side: Side; quote: string }[];
  dependence: { label: string; note: string; copied: string[] };
  fix: FixView;
  /** The shortcuts of this attempt (features/shortcuts): at most two; empty when no approved detector fires (then `fix` stays). */
  shortcuts: ShortcutView[];
  /** "Nega X, Y emas?" from the stored caps; replaces the generic biggest fix on the page. */
  explanation: Explanation;
  skills: SkillView[];
  transcript: { text: string; copied: boolean }[];
  /** The transcript with the student's mistakes marked (also marks the copied runs); null for a result scored before argument-evaluator 0.2.0. */
  transcriptFixes: TranscriptFixesView | null;
  durationMs: number;
  retry: { previousBand: number; band: number; goal: GoalOutcome | null; goalText: string | null } | null;
  developmentEvaluator: boolean;
}

export const GOAL_TEXT: Record<GoalOutcome, string> = { met: "Maqsadga erishildi", partly: "Hali yo’q", not_met: "Hali yo’q" };

const VERDICT_LABEL: Record<PointVerdict, string> = {
  developed: "Rivojlantirilgan",
  stated: "Aytilgan, sababsiz",
  not_used: "Ishlatilmagan",
  misread: "Noto’g’ri tushunilgan",
};

const DEPENDENCE_LABEL = {
  own_development: "O’z so’zlaringiz bilan",
  heavily_dependent: "Ro’yxatga tayangan",
  reads_prompts: "Ro’yxatdan o’qilgan",
} as const;

const ZERO_TEXT = {
  memorized_or_irrelevant: "Ball 0, chunki javob bu fikrni asoslamaydi: u tayyorlab kelingandek yoki boshqa narsa haqida.",
  no_point_addressed: "Ball 0, chunki hech bir ro’yxatdan fikr ishlatilmadi.",
  below_B1: "Ball 0, chunki til darajasi B1 dan past.",
} as const;

function verdictOf(status: PointStatus): PointVerdict {
  return status === "developed" ? "developed" : status === "restated" ? "stated" : status === "misread" ? "misread" : "not_used";
}

/** Character ranges of the transcript's tokens, normalised exactly as `tokenize` normalises them. */
function tokenRanges(transcript: string): { start: number; end: number; norm: string }[] {
  const ranges: { start: number; end: number; norm: string }[] = [];
  for (const match of transcript.matchAll(/[\p{L}\p{N}'‘’ʼ`´]+/gu)) {
    const [norm] = tokenize(match[0]);
    if (!norm) continue;
    ranges.push({ start: match.index!, end: match.index! + match[0].length, norm });
  }
  return ranges;
}

/** The transcript in pieces, with the runs copied from the lists (measured by prompt-overlap.ts) marked. */
export function markCopied(transcript: string, spans: readonly string[]): { text: string; copied: boolean }[] {
  const tokens = tokenRanges(transcript);
  // Tokenizing one word can split it (hyphens): keep this simple and exact, a run matches whole tokens in order.
  const marks: [number, number][] = [];
  let from = 0;
  for (const span of spans) {
    const words = span.split(" ");
    for (let i = from; i + words.length <= tokens.length; i++) {
      if (words.every((w, k) => tokens[i + k].norm === w)) {
        marks.push([tokens[i].start, tokens[i + words.length - 1].end]);
        from = i + words.length;
        break;
      }
    }
  }
  const pieces: { text: string; copied: boolean }[] = [];
  let at = 0;
  for (const [start, end] of marks) {
    if (start > at) pieces.push({ text: transcript.slice(at, start), copied: false });
    pieces.push({ text: transcript.slice(start, end), copied: true });
    at = end;
  }
  if (at < transcript.length) pieces.push({ text: transcript.slice(at), copied: false });
  return pieces.filter((p) => p.text.length > 0);
}

/** The character ranges of the copied pieces (the pieces tile the transcript, so a running sum gives each one's place). */
function copiedRanges(pieces: readonly { text: string; copied: boolean }[]): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = [];
  let at = 0;
  for (const piece of pieces) {
    if (piece.copied) ranges.push({ start: at, end: at + piece.text.length });
    at += piece.text.length;
  }
  return ranges;
}

function goalOutcome(result: Q8Result): GoalOutcome | null {
  const outcome = result.assessment.retry_review?.objectives[0]?.outcome;
  return outcome === "achieved" ? "met" : outcome === "partly_achieved" ? "partly" : outcome === "not_achieved" ? "not_met" : null;
}

export function buildPart3View(
  result: Q8Result,
  context: {
    task: Pick<PublicArgumentTask, "title" | "statement" | "points">;
    transcript: string;
    durationMs: number;
    bandLabels: readonly { band: number; label: string }[];
    previous: Q8Result | null;
    isDevelopmentProvider: boolean;
    explain?: ExplainContext;
  },
): Part3ResultView {
  const { task } = context;
  const s = result.scoring;
  const a = result.assessment;
  const targetLabel = context.bandLabels.find((b) => b.band === s.target_band)?.label ?? "C1";
  const gap = s.target_band - s.band;
  const targetText =
    gap > 0
      ? `Maqsad: Ball ${s.target_band} (${targetLabel}). Siz undan ${gap} ball pastdasiz.`
      : gap === 0
        ? `Maqsadingizga yetdingiz: Ball ${s.target_band} (${targetLabel}).`
        : `Maqsadingizdan (Ball ${s.target_band}, ${targetLabel}) yuqori.`;

  const side = (which: Side): SideView => {
    const rows = a.points
      .filter((p) => pointById(task, p.id).side === which)
      .map((p): PointRow => {
        const verdict = verdictOf(p.status);
        return {
          id: p.id,
          text: pointById(task, p.id).text,
          chosen: result.chosen_points.includes(p.id),
          verdict,
          verdictLabel: verdict === "stated" && p.rebutted ? "Aytilgan, keyin rad etilgan" : VERDICT_LABEL[verdict],
          note: p.note,
          quote: verdict === "not_used" ? "" : p.development_evidence || p.evidence,
        };
      });
    const count = s.sides[which];
    return {
      side: which,
      title: SIDE_LABELS[which],
      summary: `${count.covered} used · ${count.developed} developed`,
      points: rows,
    };
  };

  const pieces = markCopied(context.transcript, result.overlap.copied_spans);
  const copiedSentences = sentencesWithCopies(context.transcript, pieces);

  const previousLevels = context.previous?.assessment.features;
  const skills = FEATURES.map((feature): SkillView => {
    const f = a.features[feature];
    const level = f.level === "not_assessed" ? null : (f.level as Q8Level);
    const before = previousLevels?.[feature].level;
    const previousLevelLabel = before && before !== "not_assessed" && level && before !== level ? Q8_LEVEL_LABELS[before as Q8Level] : null;
    return {
      feature,
      name: FEATURE_LABELS[feature],
      level,
      levelLabel: level ? Q8_LEVEL_LABELS[level] : "Baholanmadi",
      previousLevelLabel,
      quote: f.evidence[0] ?? null,
      note: f.note || null,
    };
  });

  const shortcuts = detectShortcuts({ part: "3", ml: null, q8: result, transcript: context.transcript, durationMs: context.durationMs, prompts: [], q3Kind: null });
  return {
    taskTitle: task.title,
    statement: task.statement,
    band: s.band,
    bandLabel: s.label,
    bandMax: s.band_max,
    targetBand: s.target_band,
    headline: `Part 3 · Ball ${s.band} · ${s.label}`,
    targetText,
    zeroText: s.zero_reason ? ZERO_TEXT[s.zero_reason] : null,
    provisional: s.provisional,
    sides: [side("for"), side("against")],
    chooseTwo: s.needs_two_points_per_side,
    ownPoints: a.own_points.map((p) => ({ side: p.side, quote: p.evidence })),
    dependence: { label: DEPENDENCE_LABEL[s.dependence], note: a.prompt_dependence.note, copied: copiedSentences },
    fix: fixView(result, task, copiedSentences),
    shortcuts,
    explanation: explainQ8(result, shortcuts, context.explain),
    skills,
    transcript: pieces,
    transcriptFixes: buildTranscriptFixes(context.transcript, a.sentence_fixes, copiedRanges(pieces), a.strengths.map((s) => s.quote)),
    durationMs: context.durationMs,
    retry: context.previous
      ? { previousBand: context.previous.scoring.band, band: s.band, goal: goalOutcome(result), goalText: context.previous.retry_focus[0]?.objective ?? null }
      : null,
    developmentEvaluator: context.isDevelopmentProvider,
  };
}

/**
 * The Biggest fix card for a stored Part 3 result, from the result and its transcript alone (the dashboard's card;
 * the result page builds the same view inside `buildPart3View`).
 */
export function part3BiggestFix(result: Q8Result, task: Pick<PublicArgumentTask, "points">, transcript: string): FixView {
  const pieces = markCopied(transcript, result.overlap.copied_spans);
  return fixView(result, task, sentencesWithCopies(transcript, pieces));
}

/** The sentences of the transcript that contain a copied run, as the student said them. */
function sentencesWithCopies(transcript: string, pieces: { text: string; copied: boolean }[]): string[] {
  if (!pieces.some((p) => p.copied)) return [];
  const sentences = transcript.match(/[^.!?]+[.!?]*/g) ?? [];
  const copied = pieces.filter((p) => p.copied).map((p) => p.text);
  return sentences.map((s) => s.trim()).filter((s) => copied.some((c) => s.includes(c)));
}

function fixView(result: Q8Result, task: Pick<PublicArgumentTask, "points">, copied: string[]): FixView {
  const fix = result.scoring.biggest_fix;
  const a = result.assessment;
  const focus = result.retry_focus[0];
  const goalFor = (tryInstead: string) => ({
    goal: focus && focus.objective !== tryInstead ? focus.objective : null,
    check: focus?.success_check ?? null,
  });
  const firstSentence = (a.points.find((p) => p.evidence)?.evidence ?? "").trim();
  const pointText = (id: PointId) => `${id}. ${pointById(task, id).text}`;

  switch (fix.kind) {
    case "own_words":
      return {
        label: "O’z so’zlari",
        quoteKind: "student",
        quoteLabel: "Javobingiz shunday boshlandi",
        quote: firstSentence || a.features.grammar.evidence[0] || "",
        adviceLabel: "Keyingi qadam",
        tryInstead: "Berilgan fikrni ikkala ro’yxatdagi fikrlar bilan asoslang.",
        ...goalFor(""),
      };
    case "prompt_dependence": {
      const headline = fix.level === "reads_prompts" ? OWN_WORDS_HEADLINE : EXPLAIN_HEADLINE;
      return {
        label: `Ro’yxatdagi so’zlar · ${DEPENDENCE_LABEL[fix.level]}`,
        quoteKind: "student",
        quoteLabel: "Ro’yxatdan so’zma-so’z aytdingiz",
        quote: copied[0] ?? a.prompt_dependence.evidence[0] ?? firstSentence,
        adviceLabel: "Keyingi qadam",
        tryInstead: headline,
        ...goalFor(headline),
      };
    }
    case "section_coverage": {
      const point = a.points.find((p) => p.id === fix.point_id);
      const sideName = fix.missing_side === "both" ? "Ikkala tomon" : `${SIDE_LABELS[fix.missing_side]} side`;
      const tryInstead = point?.model_answer || CHOOSE_TWO;
      return {
        label: `${sideName} · Ishlatilmagan`,
        quoteKind: "task",
        quoteLabel: "Ishlatsa bo’ladigan fikr",
        quote: pointText(fix.point_id),
        adviceLabel: "Buning o’rniga sinang",
        tryInstead,
        ...goalFor(tryInstead),
      };
    }
    case "point_development": {
      const sideName = `${SIDE_LABELS[fix.side]} side`;
      if (fix.reason === "too_few_points" || fix.point_id === null) {
        const used = result.scoring.sides[fix.side].covered;
        return {
          label: `${sideName} · 2 tadan ${used} ta fikr`,
          quoteKind: "task",
          quoteLabel: "Topshiriq nima so’raydi",
          quote: CHOOSE_TWO,
          adviceLabel: "Keyingi qadam",
          tryInstead: `${SIDE_LABELS[fix.side]} ro’yxatidan ikkinchi fikrni qo’shing va unga sabab yoki misol keltiring.`,
          ...goalFor(""),
        };
      }
      const point = a.points.find((p) => p.id === fix.point_id)!;
      if (fix.reason === "rebutted") {
        return {
          label: `${fix.point_id} · Stated, then argued against`,
          quoteKind: "student",
          quoteLabel: "Siz aytdingiz",
          quote: point.evidence,
          adviceLabel: "Keyingi qadam",
          tryInstead: REBUTTAL_HEADLINE,
          ...goalFor(REBUTTAL_HEADLINE),
        };
      }
      const tryInstead = point.model_answer || `${fix.point_id} uchun sabab yoki misol keltiring.`;
      return {
        label: `${fix.point_id} · Stated, no reason`,
        quoteKind: "student",
        quoteLabel: "Siz aytdingiz",
        quote: point.evidence,
        adviceLabel: "Buning o’rniga sinang",
        tryInstead,
        ...goalFor(tryInstead),
      };
    }
    case "feature": {
      const f = a.features[fix.feature];
      const error = a.errors.find((e) => e.type === fix.feature);
      const label = `${FEATURE_LABELS[fix.feature]} · ${f.level === "not_assessed" ? "Baholanmadi" : Q8_LEVEL_LABELS[f.level as Q8Level]}`;
      if (error) {
        return { label, quoteKind: "student", quoteLabel: "Siz aytdingiz", quote: error.quote, adviceLabel: "Buning o’rniga sinang", tryInstead: error.correction, ...goalFor(error.correction) };
      }
      const tryInstead = f.how_to_improve;
      return {
        label,
        quoteKind: "student",
        quoteLabel: "So’zlaringiz",
        quote: f.evidence[0] ?? firstSentence,
        adviceLabel: "Keyingi qadam",
        tryInstead,
        ...goalFor(tryInstead),
      };
    }
  }
}
