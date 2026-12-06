import type { ShortcutId } from "./types";

/*
 * A shortcut is shown to students only once Umid approves its detector (decided 6 Dec): he marks each firing of the
 * detector on stored attempts right or wrong (`npm run shortcuts:review` writes the sheet), and a detector ships at 9
 * right out of 10 or better. After launch each firing is logged with whether the retry improved that part.
 *
 * The four Part 2 detectors were live before this rule (the 29 Nov fix cards) and stay on. On 6 Dec Umid approved eight more
 * (their rows of the plan's table). Every other one is OFF until its id is added here by his decision, together with the
 * sheet that shows its score: p11_first_sentence, p12_one_picture, p12_better_words, p12_wrong_template and
 * p3_no_intro_conclusion wait for the review CSV (`npm run shortcuts:review`).
 */
export const APPROVED_SHORTCUTS: ReadonlySet<ShortcutId> = new Set<ShortcutId>([
  // Live before the rule.
  "q3_time",
  "q3_story",
  "q1_details",
  "too_short",
  // Approved by Umid, 6 Dec.
  "p11_unanswered",
  "p11_language_a2",
  "q2_missing",
  "story_off_card",
  "language_b1",
  "p3_one_side",
  "p3_reads_prompts",
  "p3_against_late",
]);

export const isApproved = (id: ShortcutId): boolean => APPROVED_SHORTCUTS.has(id);
