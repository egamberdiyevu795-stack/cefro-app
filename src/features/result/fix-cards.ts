import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { Q3Kind } from "@/content/speaking/part2-q3-kind";
import { examPartOfResult } from "@/domain/speaking/exam-part";
import { detectShortcuts, type ShortcutId, type ShortcutView } from "@/features/shortcuts";

/*
 * Fix cards (decided 29 Nov), now the first step of “Shortcut by weakness” (decided 6 Dec, features/shortcuts): after a
 * scored attempt the result looks for specific problems it has a lesson for and shows up to two short fix cards instead
 * of the generic “Biggest fix”: what we saw (the student's own words), what it costs, a 1-minute fix taken from the
 * lesson, and “Qayta urinish”, plus “Mashq qilish” (the practice sheet). Detection reads only what the evaluator already
 * produced: no extra model call.
 *
 * Part 2's four first detectors: q3_time, q3_story (only on a card whose Q3 is tagged "general"), q1_details, too_short.
 * The rest of the table lives in features/shortcuts/detectors.ts; a detector is shown only once Umid approves it.
 */
export type FixCardId = ShortcutId;
export type FixCardView = ShortcutView;
export { RAN_OUT_MS, SHORT_MS } from "@/features/shortcuts/detectors";

/** The shortcuts of a stored multilevel result (Parts 1.1, 1.2 and 2): at most two, by the fastest-gain rule. */
export function detectFixCards(result: MultilevelResult, transcript: string, durationMs: number, q3Kind: Q3Kind | null = null, prompts: readonly string[] = []): FixCardView[] {
  const part = examPartOfResult(result);
  if (!part || part === "3") return [];
  return detectShortcuts({ part, ml: result, q8: null, transcript, durationMs, prompts, q3Kind });
}

/** The first of them (the one card Part 2 showed before). */
export function detectFixCard(result: MultilevelResult, transcript: string, durationMs: number, q3Kind: Q3Kind | null = null, prompts: readonly string[] = []): FixCardView | null {
  return detectFixCards(result, transcript, durationMs, q3Kind, prompts)[0] ?? null;
}
