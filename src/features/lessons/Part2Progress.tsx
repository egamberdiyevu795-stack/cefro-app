"use client";

import { PART2_MAP, mapStates } from "@/content/lesson-flow/map";
import type { LessonProgress } from "@/domain/lessons/progress";
import { useLessonProgress } from "@/features/lesson-flow/LessonsMap";

/** Under "Part 2" in Darslar: how many of its lessons the student has finished (from the server and this browser). */
export function Part2Progress({ owner, server }: { owner: string; demo: boolean; server?: LessonProgress }) {
  const progress = useLessonProgress(owner, server);
  const done = mapStates(progress?.done ?? {}).filter((s) => s === "done").length;
  return (
    <span className="block text-caption text-fg-muted" data-testid="part2-progress">
      {progress === null || done === 0 ? `${PART2_MAP.length} ta qisqa dars` : done === PART2_MAP.length ? "Hammasi tugallandi" : `${done} / ${PART2_MAP.length} tugallandi`}
    </span>
  );
}
