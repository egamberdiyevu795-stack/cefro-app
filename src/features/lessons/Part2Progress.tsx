"use client";

import { PART2_MAP, mapStates, minutesLeft } from "@/content/lesson-flow/map";
import type { LessonProgress } from "@/domain/lessons/progress";
import { useLessonProgress } from "@/features/lesson-flow/LessonsMap";
import { PartProgressLine } from "./PartProgressLine";

/** Under "Part 2" in Darslar: how many of its lessons the student has finished and about how long the rest take (from the server and this browser). */
export function Part2Progress({ owner, server }: { owner: string; demo: boolean; server?: LessonProgress }) {
  const progress = useLessonProgress(owner, server);
  const done = mapStates(progress?.done ?? {}).filter((s) => s === "done").length;
  return <PartProgressLine done={done} total={PART2_MAP.length} minutes={minutesLeft(progress?.done ?? {}, [PART2_MAP])} testId="part2-progress" />;
}
