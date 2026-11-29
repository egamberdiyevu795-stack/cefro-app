import { INTRO_FLOW } from "./intro";
import { PART2_LESSON_0 } from "./part2-lesson-0";
import { PART2_LESSON_1 } from "./part2-lesson-1";
import type { LessonFlow } from "./types";

export const LESSON_FLOWS: readonly LessonFlow[] = [INTRO_FLOW, PART2_LESSON_0, PART2_LESSON_1];

export function getLessonFlow(step: string): LessonFlow | undefined {
  return LESSON_FLOWS.find((flow) => flow.step === step);
}

export type * from "./types";
export { LESSONS_OF_PART } from "./types";
export { examFromDays, examPlan, minutesPerDay } from "./exam-plan";
