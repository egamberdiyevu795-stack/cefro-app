"use client";

import { PART3_MAP, mapStates, minutesLeft } from "@/content/lesson-flow/map";
import type { LessonProgress } from "@/domain/lessons/progress";
import { useLessonProgress } from "@/features/lesson-flow/LessonsMap";
import { PartProgressLine } from "./PartProgressLine";

/** Under "Part 3" in Darslar: how many of its lessons the student has finished and about how long the rest take (from the server and this browser). */
export function Part3Progress({ owner, server }: { owner: string; demo: boolean; server?: LessonProgress }) {
  const progress = useLessonProgress(owner, server);
  const done = mapStates(progress?.done ?? {}, PART3_MAP).filter((s) => s === "done").length;
  return <PartProgressLine done={done} total={PART3_MAP.length} minutes={minutesLeft(progress?.done ?? {}, [PART3_MAP])} testId="part3-progress" />;
}
