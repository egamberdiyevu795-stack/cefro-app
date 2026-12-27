import type { ExamPartId } from "@/domain/speaking/exam-part";
import type { ShortcutView } from "@/features/shortcuts";
import type { LessonPick } from "./lesson-rule";
import type { QuickWin, StoredQuickWins } from "./quick-wins";

/*
 * "Why this score, not higher" (Umid, 6 Dec). Everything here is read from the stored result: the caps that held the band,
 * the question statuses with the student's own quotes, the repeated error patterns, the strengths. No new AI call.
 */

/** What held a band down. The first three are STRUCTURE caps (free points); `language` is the slow one. */
export type CapKind = "questions" | "coverage" | "prompt_reading" | "language";

/** The order inside the structure caps: questions answered, then coverage, then prompt reading. */
export const STRUCTURE_ORDER: readonly Exclude<CapKind, "language">[] = ["questions", "coverage", "prompt_reading"];

export interface BindingCap {
  kind: CapKind;
  /** The cap's value: the band can be at most this. */
  cap: number;
  /** The band the part would have if only this cap were lifted; null when another cap holds the same band (no gain alone). */
  ifLifted: number | null;
}

/** A part's caps, read from its stored result. */
export interface PartAnalysis {
  part: ExamPartId;
  band: number;
  bandMax: number;
  target: number;
  meetsTarget: boolean;
  provisional: boolean;
  /** Every cap the band is the minimum of, with its value. */
  caps: { kind: CapKind; cap: number }[];
  /** The caps that equal the band (and the band is below the maximum): what to lift. Questions/coverage/reading before language. */
  binding: BindingCap[];
  /** The band if every binding cap were lifted (the best of the remaining caps), as a rule, never a promise; null when nothing binds. */
  ifAllLifted: number | null;
  /** Machine facts for the copy: questions answered, the language level … */
  facts: { onTopic?: number; questionCount?: number; languageLevel?: string; sides?: { for: number; against: number }; dependence?: string };
}

export interface Strength {
  feature: string;
  quote: string;
  note: string;
}

export interface Reason {
  /** "questions" | "coverage" | "prompt_reading" | "language", also the key of the "Bu noto’g’ri" flag. */
  kind: CapKind;
  /**
   * The rule from the caps ("2 of 3 questions → at most 3"). Null when the rule would contradict itself: every question was
   * answered but the questions cap still holds (an answer cut off, the time ran out), so there is no honest count to show; the part's
   * quick win says what happened instead.
   */
  rule: string | null;
  /** The student's own words that show it; null when there are none (a question not answered at all). */
  quote: { label: string; text: string } | null;
  /** The question it is about (1-3 within the part), when the reason is an answer that is missing. */
  question?: number | null;
  /** One fix line. */
  fix: string;
  /** The band this reason alone holds back, if lifted. */
  ifLifted: number | null;
  /** Coverage reasons: how many points were covered on each side ("Tarafdor: 2 ✓ · Qarshi: 0 ✗") instead of a quote of a good sentence. */
  counts: { for: number; against: number } | null;
  /** What opens: the shortcut's practice sheet when an approved one fits, else the part's first lesson by the lesson rule. */
  shortcut: ShortcutView | null;
  lesson: { step: string; title: string };
  /** A model answer, shown behind a tap. */
  modelAnswer: string | null;
}

export interface Ladder {
  /** The rule's wording, never a promise: "Without the question cap the band stays at most 4 …". */
  text: string;
  /** The band the rule gives without the binding caps (null when two caps bind together and no number is honest). */
  without: number | null;
}

/** What the explanation needs besides the stored result: the student's progress and what the extra call stored. */
export interface ExplainContext {
  /** The student's finished lesson steps (any record keyed by step); unset = nothing finished (the lesson rule's first case). */
  done?: Readonly<Record<string, unknown>>;
  /** What the extra quick-wins call stored for this attempt (AttemptView.quickWins, validated here). */
  quickWins?: unknown;
  /** The student's own words: a sentence they already say is praised, not taught again (Part 1.2, level-up.ts). */
  transcript?: string | null;
}

export interface Explanation {
  analysis: PartAnalysis;
  /** "Nega 3, 4 emas?": the band asked about, and the one above it (the target, or the next band). */
  title: { band: number; above: number } | null;
  strengths: Strength[];
  reasons: Reason[];
  ladder: Ladder | null;
  /** Quick wins, biggest point gain first (docs/quick-wins.md). All of them: the page shows up to 3, the mock page 1. */
  quickWins: QuickWin[];
  /** The part's lessons by the lesson rule (never empty for a scored part): the page shows up to 2, the mock page 1. */
  lessons: LessonPick[];
  /** What the extra call stored, as checked; null when it did not run. For the review export and the golden test. */
  storedQuickWins: StoredQuickWins | null;
  /** The transcript the result was read with; absent where the caller had none. */
  transcript?: string | null;
}
