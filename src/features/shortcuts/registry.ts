import { DETECTORS } from "./detectors";
import type { ShortcutId, ShortcutSpec } from "./types";

/**
 * Every shortcut, in the order of the plan's table (which breaks ties inside a gain tier). `tier` is the fastest-gain
 * rule (types.ts): 1 = answer everything (free points), 2 = structure and length, 3 = language level.
 * The lesson link and the practice screens (content/lesson-flow/shortcut-flows.ts) are the table's “Shortcut screens”.
 */
const spec = (id: ShortcutId, part: ShortcutSpec["part"], tier: ShortcutSpec["tier"], lesson: ShortcutSpec["lesson"]): ShortcutSpec => ({ id, part, tier, lesson, detect: DETECTORS[id] });

export const SHORTCUTS: readonly ShortcutSpec[] = [
  spec("p11_unanswered", "1.1", 1, { step: "part-1-1-lesson-2", title: null }),
  spec("p11_first_sentence", "1.1", 2, { step: "part-1-1-lesson-2", title: null }),
  spec("p11_language_a2", "1.1", 3, { step: "part-1-1-lesson-3", title: null }),
  spec("p12_one_picture", "1.2", 1, { step: "part-1-2-lesson-2", title: null }),
  spec("p12_better_words", "1.2", 3, { step: "part-1-2-lesson-2", title: null }),
  spec("p12_wrong_template", "1.2", 2, { step: "part-1-2-lesson-3", title: null }),
  spec("q3_time", "2", 1, { step: "part-2-lesson-7", title: "Imtihon kuni qoidalari" }),
  spec("q3_story", "2", 1, { step: "part-2-lesson-1", title: "Uchta savol" }),
  spec("q1_details", "2", 1, { step: "part-2-lesson-2", title: "Javob boshi" }),
  spec("too_short", "2", 2, { step: "part-2-lesson-3a", title: "Javob o’rtasi" }),
  spec("q2_missing", "2", 1, { step: "part-2-lesson-4", title: null }),
  spec("story_off_card", "2", 2, { step: "part-2-lesson-bridge", title: null }),
  spec("language_b1", "2", 3, { step: "part-2-lesson-3a", title: "Javob o’rtasi" }),
  spec("p3_one_side", "3", 1, { step: "part-3-lesson-1", title: null }),
  spec("p3_reads_prompts", "3", 1, { step: "part-3-lesson-1", title: null }),
  spec("p3_no_intro_conclusion", "3", 2, { step: "part-3-lesson-2a", title: null }),
  spec("p3_against_late", "3", 1, { step: "part-3-lesson-4", title: null }),
];
