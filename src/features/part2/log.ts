import { lessonProperties, roundProperties, type LessonStats, type RoundStats } from "@/domain/part2/round-log";
import { track } from "@/features/speaking-practice/lib/analytics";

/** Peeks, retries and timings go to the analytics events (table `analytics_events`, names part2_round_done / part2_lesson_done). */
export const logRound = (stats: RoundStats): void => track("part2_round_done", { taskId: stats.card, properties: roundProperties(stats) });
export const logLesson = (stats: LessonStats, card: string): void => track("part2_lesson_done", { taskId: card, properties: lessonProperties(stats) });

/** Milliseconds clock for round timings (a plain function, so components only call it from handlers and effects). */
export const nowMs = (): number => performance.now();
