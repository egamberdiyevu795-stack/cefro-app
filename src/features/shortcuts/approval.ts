import type { ShortcutId } from "./types";

/*
 * A shortcut is shown to students only once Umid approves its detector (decided 6 Dec): he marks each firing of the
 * detector on stored attempts right or wrong (`npm run shortcuts:review` writes the sheet), and a detector ships at 9
 * right out of 10 or better. After launch each firing is logged with whether the retry improved that part.
 *
 * The four Part 2 detectors below were live before this rule (the 29 Nov fix cards) and stay on. Every other one is OFF
 * until its id is added here by Umid's decision, together with the sheet that shows its score.
 */
export const APPROVED_SHORTCUTS: ReadonlySet<ShortcutId> = new Set<ShortcutId>(["q3_time", "q3_story", "q1_details", "too_short"]);

export const isApproved = (id: ShortcutId): boolean => APPROVED_SHORTCUTS.has(id);
