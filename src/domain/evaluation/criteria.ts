import { SKILL_NAMES } from "@/content/copy/uz";
/** Assessment criteria for speaking. Order here is display order. */
export const SPEAKING_CRITERIA = [
  "fluency_coherence",
  "grammar",
  "vocabulary",
  "pronunciation",
  "task_achievement",
] as const;

export type SpeakingCriterion = (typeof SPEAKING_CRITERIA)[number];

/** In Uzbek, like every skill name the student reads (content/copy/uz.ts, `SKILL_NAMES`). */
export const CRITERION_LABELS: Record<SpeakingCriterion, string> = {
  fluency_coherence: SKILL_NAMES.fluency_coherence,
  grammar: SKILL_NAMES.grammar,
  vocabulary: SKILL_NAMES.vocabulary,
  pronunciation: SKILL_NAMES.pronunciation,
  task_achievement: SKILL_NAMES.task_achievement,
};

/** Criterion scores are integers on a 0–10 scale (see the rubric for band mapping). */
export const CRITERION_SCORE_MAX = 10;
