"use client";

import { PART11_MAP, PART12_MAP, mapStates } from "@/content/lesson-flow/map";
import type { LessonProgress } from "@/domain/lessons/progress";
import { useLessonProgress } from "@/features/lesson-flow/LessonsMap";

/**
 * "X / Y tugallandi" under "Part 1" (lessons done across 1.1 and 1.2) and under "Part 1.1" / "Part 1.2" (that half only),
 * from the server and this browser. Always the same form, also at 0.
 */
export function Part1Progress({ owner, server, half }: { owner: string; server?: LessonProgress; half: "1" | "1.1" | "1.2" }) {
  const progress = useLessonProgress(owner, server);
  const maps = half === "1" ? [PART11_MAP, PART12_MAP] : half === "1.1" ? [PART11_MAP] : [PART12_MAP];
  const total = maps.reduce((n, m) => n + m.length, 0);
  const done = maps.reduce((n, m) => n + mapStates(progress?.done ?? {}, m).filter((s) => s === "done").length, 0);
  return (
    <span className="block text-caption text-fg-muted" data-testid={`part${half.replace(".", "")}-progress`}>
      {done} / {total} tugallandi
    </span>
  );
}
