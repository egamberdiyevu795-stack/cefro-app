import type { EventProperties } from "@/domain/analytics/events";

/**
 * What is logged for the memorising rounds (docs: "track peeks, retries and time per round"). Sent through the
 * analytics events pipeline (`part2_round_done` / `part2_lesson_done`): flat numbers and words only, never speech text.
 */
export interface RoundStats {
  lesson: string;
  chunk: string;
  /** 1–3, or 4 for the join round. */
  round: number;
  /** Times the student revealed the hidden text. Unlimited, never blocks. */
  peeks: number;
  /** Times the student tapped a key phrase to hear it at 0.75x (round 1; item 31). Optional: older callers do not count it. */
  phraseTaps?: number;
  /** Attempts that did not pass (speech below the threshold, or "Again"). */
  retries: number;
  /** From the first look at the round to passing it. */
  ms: number;
  /** Best share of words matched (0–100), or null when the student confirmed by tap. */
  matchPct: number | null;
  method: "speech" | "tap";
  card: string;
}

/** A clean run = no peeks, no retries. A chunk is "ready" after one clean run of its last round. */
export const isCleanRun = (s: Pick<RoundStats, "peeks" | "retries">): boolean => s.peeks === 0 && s.retries === 0;

export function roundProperties(s: RoundStats): EventProperties {
  return { lesson: s.lesson, chunk: s.chunk, round: s.round, peeks: s.peeks, retries: s.retries, ms: Math.round(s.ms), match_pct: s.matchPct, method: s.method, clean: isCleanRun(s), phrase_taps: s.phraseTaps ?? 0 };
}

export interface LessonStats {
  lesson: string;
  /** Total time on the lesson screen, ms. */
  ms: number;
  peeks: number;
  retries: number;
  rounds: number;
  /** Key-phrase taps over the whole lesson (item 31). */
  phraseTaps?: number;
}

export const lessonProperties = (s: LessonStats): EventProperties => ({ lesson: s.lesson, ms: Math.round(s.ms), peeks: s.peeks, retries: s.retries, rounds: s.rounds, phrase_taps: s.phraseTaps ?? 0 });
