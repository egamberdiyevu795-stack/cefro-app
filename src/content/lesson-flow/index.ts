import { INTRO_FLOW } from "./intro";
import { SPEAKING_INTRO } from "./speaking-intro";
import { PART11_LESSON_0 } from "./part1-1-lesson-0";
import { PART11_LESSON_1 } from "./part1-1-lesson-1";
import { PART11_LESSON_2 } from "./part1-1-lesson-2";
import { PART11_LESSON_3 } from "./part1-1-lesson-3";
import { PART11_LESSON_4A, PART11_LESSON_4B } from "./part1-1-lesson-4";
import { PART11_LESSON_5 } from "./part1-1-lesson-5";
import { PART11_LESSON_6 } from "./part1-1-lesson-6";
import { PART12_LESSON_0 } from "./part1-2-lesson-0";
import { PART12_LESSON_1 } from "./part1-2-lesson-1";
import { PART12_LESSON_2 } from "./part1-2-lesson-2";
import { PART12_LESSON_3 } from "./part1-2-lesson-3";
import { PART12_LESSON_4 } from "./part1-2-lesson-4";
import { PART12_LESSON_5 } from "./part1-2-lesson-5";
import { PART12_LESSON_6 } from "./part1-2-lesson-6";
import { PART12_LESSON_7 } from "./part1-2-lesson-7";
import { PART11_LESSON_7 } from "./part1-1-lesson-7";
import { PART2_LESSON_0 } from "./part2-lesson-0";
import { PART2_LESSON_1 } from "./part2-lesson-1";
import { PART2_LESSON_2 } from "./part2-lesson-2";
import { PART2_LESSON_3A } from "./part2-lesson-3a";
import { PART2_LESSON_3B } from "./part2-lesson-3b";
import { PART2_LESSON_4 } from "./part2-lesson-4";
import { PART2_LESSON_5 } from "./part2-lesson-5";
import { PART2_LESSON_BRIDGE } from "./part2-lesson-bridge";
import { PART2_LESSON_6 } from "./part2-lesson-6";
import { PART2_LESSON_7 } from "./part2-lesson-7";
import { PART2_LESSON_8 } from "./part2-lesson-8";
import { PART3_LESSON_0 } from "./part3-lesson-0";
import { PART3_LESSON_1 } from "./part3-lesson-1";
import { PART3_LESSON_2A } from "./part3-lesson-2a";
import { PART3_LESSON_2B } from "./part3-lesson-2b";
import { PART3_LESSON_3 } from "./part3-lesson-3";
import { PART3_LESSON_4 } from "./part3-lesson-4";
import { PART3_LESSON_5 } from "./part3-lesson-5";
import { PART3_LESSON_6 } from "./part3-lesson-6";
import { SHORTCUT_PRACTICE, SHORTCUT_STEP_PREFIX, buildShortcutFlow } from "./shortcut-flows";
import type { LessonFlow } from "./types";

export const LESSON_FLOWS: readonly LessonFlow[] = [
  INTRO_FLOW,
  SPEAKING_INTRO,
  PART12_LESSON_0,
  PART12_LESSON_1,
  PART12_LESSON_2,
  PART12_LESSON_3,
  PART12_LESSON_4,
  PART12_LESSON_5,
  PART12_LESSON_6,
  PART12_LESSON_7,
  PART11_LESSON_0,
  PART11_LESSON_1,
  PART11_LESSON_2,
  PART11_LESSON_3,
  PART11_LESSON_4A,
  PART11_LESSON_4B,
  PART11_LESSON_5,
  PART11_LESSON_6,
  PART11_LESSON_7,
  PART2_LESSON_0,
  PART2_LESSON_1,
  PART2_LESSON_2,
  PART2_LESSON_3A,
  PART2_LESSON_3B,
  PART2_LESSON_4,
  PART2_LESSON_5,
  PART2_LESSON_8,
  PART2_LESSON_BRIDGE,
  PART2_LESSON_6,
  PART2_LESSON_7,
  PART3_LESSON_0,
  PART3_LESSON_1,
  PART3_LESSON_2A,
  PART3_LESSON_2B,
  PART3_LESSON_3,
  PART3_LESSON_4,
  PART3_LESSON_5,
  PART3_LESSON_6,
];

const SHORTCUT_FLOWS = new Map<string, LessonFlow | undefined>();

export function getLessonFlow(step: string): LessonFlow | undefined {
  const found = LESSON_FLOWS.find((flow) => flow.step === step);
  if (found || !step.startsWith(SHORTCUT_STEP_PREFIX)) return found;
  // A shortcut's sheet (features/shortcuts): the screens of lessons that teach one weakness, in a row.
  // Built once per shortcut: the player reads the flow on every render and needs the same screens each time.
  if (!SHORTCUT_FLOWS.has(step)) {
    const id = step.slice(SHORTCUT_STEP_PREFIX.length);
    SHORTCUT_FLOWS.set(step, id in SHORTCUT_PRACTICE ? buildShortcutFlow(id, "Mashq qilish", (s) => LESSON_FLOWS.find((flow) => flow.step === s)) : undefined);
  }
  return SHORTCUT_FLOWS.get(step);
}

export type * from "./types";
export { RULES, type Rule, type RuleIcon } from "./rules";
export { SHERBEK, startSentenceTexts } from "./part2-lesson-2";
export { LESSONS_OF_PART } from "./types";
export { examFromDays, examPlan, minutesPerDay } from "./exam-plan";
export { PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP, mapStates, previousLesson, type MapLesson, type MapState } from "./map";
