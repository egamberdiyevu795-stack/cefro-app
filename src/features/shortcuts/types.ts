import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { Q8Result } from "@/domain/evaluation/q8/result";
import type { Q3Kind } from "@/content/speaking/part2-q3-kind";
import type { ExamPartId } from "@/domain/speaking/exam-part";

/*
 * Shortcut by weakness (decided 6 Dec, Umid). After a scored attempt the result shows the 1–2 shortcuts that fit the
 * student's mistakes; each opens only the lesson screens that teach it. Every signal is read from data the app already
 * has (the evaluator's question statuses, caps and levels, the transcript, the recording length): no extra model call.
 */

export type ShortcutId =
  // Part 1.1
  | "p11_unanswered"
  | "p11_first_sentence"
  | "p11_language_a2"
  // Part 1.2
  | "p12_one_picture"
  | "p12_better_words"
  | "p12_wrong_template"
  // Part 2
  | "q3_time"
  | "q3_story"
  | "q1_details"
  | "q2_missing"
  | "too_short"
  | "story_off_card"
  | "language_b1"
  // Part 3
  | "p3_one_side"
  | "p3_reads_prompts"
  | "p3_no_intro_conclusion"
  | "p3_against_late";

/** What a detector looks at. Exactly one of `ml` (Parts 1.1, 1.2, 2) and `q8` (Part 3) is set. */
export interface ShortcutInput {
  part: ExamPartId;
  ml: MultilevelResult | null;
  q8: Q8Result | null;
  transcript: string;
  durationMs: number;
  /** The task's question texts, in order. */
  prompts: readonly string[];
  /** Part 2 only: what the card's Question 3 asks (part2-q3-kind.ts); null when the card is not tagged. */
  q3Kind: Q3Kind | null;
}

/** A detector's finding: `quote` is what the student sees as "what we saw"; `evidence` is the line Umid reads in the review CSV. */
export interface Detection {
  quote: string;
  /** Uzbek-free machine line for the review sheet: which signal, with which numbers. */
  evidence: string;
}

export type Detector = (input: ShortcutInput) => Detection | null;

/**
 * The fastest-gain rule (the plan, "Who improves fastest"): the free points come first.
 *   1 = answer everything: a missed question or side, or the prompts read aloud (topic caps), no language change needed
 *   2 = structure and length: what the answer has room for
 *   3 = language level: slow, it moves the average of the categories
 * Within a tier the table's order decides.
 */
export type GainTier = 1 | 2 | 3;

export interface ShortcutSpec {
  id: ShortcutId;
  part: ExamPartId;
  tier: GainTier;
  /** The lesson it comes from (the URL step) and its name: the “Darsni ko’rish” link. `null` = the lesson's own header ("Part 1.2 · 2-dars"): no new copy is written for it. */
  lesson: { step: string; title: string | null };
  detect: Detector;
}

/** A shortcut as the result shows it. Uzbek text like the lessons it comes from; new texts are Umid's (placeholders). */
export interface ShortcutView {
  id: ShortcutId;
  title: string;
  /** What we saw. `quote` is the student's own words (or their time). */
  saw: { label: string; quote: string };
  /** What it costs. */
  cost: string;
  /** The 1-minute fix, and the exact English words to say, when there are any. */
  fix: string;
  words: string | null;
  lesson: { step: string; title: string };
  /** The practice sheet's flow step (`shortcut:<id>`), see content/lesson-flow/shortcut-flows.ts. */
  practiceStep: string;
}
