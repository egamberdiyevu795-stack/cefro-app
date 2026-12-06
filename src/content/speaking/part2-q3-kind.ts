import type { SpeakingTask } from "@/domain/speaking/task";
import { b2Part2AdviceFromSomeone } from "./b2/part-2-advice-from-someone";
import { b2Part2ATradition } from "./b2/part-2-a-tradition";
import { b2Part2GoalYouSet } from "./b2/part-2-goal-you-set";
import { b2Part2HappyDay } from "./b2/part-2-happy-day";
import { b2Part2ImportantDecision } from "./b2/part-2-important-decision";
import { b2Part2TryingAndFailing } from "./b2/part-2-trying-and-failing";
import { b2Part2WorkingInATeam } from "./b2/part-2-working-in-a-team";

/*
 * Part 2 cards tagged by what Question 3 asks (decided 6 Dec, Umid): "general" = people in general (almost every card),
 * "personal" = the student themselves (rare). The “own story in Q3” fix card fires only on a "general" Q3: on a
 * "personal" one an answer about yourself is right. Kept beside the tasks, not inside them, so tagging a card never
 * changes a task's content (and so never needs a version bump).
 */
export type Q3Kind = "general" | "personal";

export const PART2_Q3_KIND: Readonly<Record<string, Q3Kind>> = {
  "b2-part2-advice-from-someone": "general",
  "b2-part2-important-decision": "general",
  "b2-part2-goal-you-set": "general",
  "b2-part2-working-in-a-team": "general",
  "b2-part2-trying-and-failing": "general",
  "b2-part2-a-tradition": "general",
  "b2-part2-happy-day": "general",
};

/** The tag of a Part 2 card, or null when it has none (then no detector may rely on it). */
export function q3KindOfTask(taskId: string): Q3Kind | null {
  return PART2_Q3_KIND[taskId] ?? null;
}

const TAGGED_TASKS: readonly Pick<SpeakingTask, "id" | "prompts">[] = [
  b2Part2AdviceFromSomeone,
  b2Part2ImportantDecision,
  b2Part2GoalYouSet,
  b2Part2WorkingInATeam,
  b2Part2TryingAndFailing,
  b2Part2ATradition,
  b2Part2HappyDay,
];

/** The same, from the task's own Question 3 text (a result view knows the questions, not always the task id). */
export function q3KindOfPrompt(q3Prompt: string | undefined): Q3Kind | null {
  if (!q3Prompt) return null;
  const task = TAGGED_TASKS.find((t) => t.prompts[2] === q3Prompt);
  return task ? q3KindOfTask(task.id) : null;
}
