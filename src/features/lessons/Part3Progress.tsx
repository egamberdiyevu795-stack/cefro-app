"use client";

import { PART3_MAP, mapStates } from "@/content/lesson-flow/map";
import type { LessonProgress } from "@/domain/lessons/progress";
import { useLessonProgress } from "@/features/lesson-flow/LessonsMap";

/** Under "Part 3" in Darslar: how many of its lessons the student has finished (from the server and this browser). */
export function Part3Progress({ owner, server }: { owner: string; demo: boolean; server?: LessonProgress }) {
  const progress = useLessonProgress(owner, server);
  const done = mapStates(progress?.done ?? {}, PART3_MAP).filter((s) => s === "done").length;
  return (
    <span className="block text-caption text-fg-muted" data-testid="part3-progress">
      {progress === null || done === 0 ? `${PART3_MAP.length} ta qisqa dars` : done === PART3_MAP.length ? "Hammasi tugallandi" : `${done} / ${PART3_MAP.length} tugallandi`}
    </span>
  );
}
