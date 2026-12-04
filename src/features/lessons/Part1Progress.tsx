"use client";

import { PART11_MAP, PART12_MAP, mapStates } from "@/content/lesson-flow/map";
import type { LessonProgress } from "@/domain/lessons/progress";
import { useLessonProgress } from "@/features/lesson-flow/LessonsMap";

/** Under "Part 1.1" / "Part 1.2" in Darslar: how many of its lessons the student has finished (from the server and this browser). */
export function Part1Progress({ owner, server, half }: { owner: string; server?: LessonProgress; half: "1.1" | "1.2" }) {
  const progress = useLessonProgress(owner, server);
  const map = half === "1.1" ? PART11_MAP : PART12_MAP;
  const done = mapStates(progress?.done ?? {}, map).filter((s) => s === "done").length;
  return (
    <span className="block text-caption text-fg-muted" data-testid={`part${half.replace(".", "")}-progress`}>
      {progress === null || done === 0 ? `${map.length} ta dars` : done === map.length ? "Hammasi tugallandi" : `${done} / ${map.length} tugallandi`}
    </span>
  );
}
