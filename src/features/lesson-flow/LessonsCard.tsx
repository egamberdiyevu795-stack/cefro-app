"use client";

import { Card, PillButton } from "@/components/ds";
import { PART2_MAP, mapStates } from "@/content/lesson-flow/map";
import { mockLink } from "@/features/demo/demo-mode";
import type { LessonProgress } from "@/domain/lessons/progress";
import { useLessonProgress } from "./LessonsMap";

/** Home: the way into "Darslar" (the lessons map), with how far the student is in Part 2. */
export function LessonsCard({ owner, demo, className, server }: { owner: string; demo: boolean; className?: string; server?: LessonProgress }) {
  const progress = useLessonProgress(owner, server);
  const states = mapStates(progress?.done ?? {});
  const done = states.filter((s) => s === "done").length;
  const current = PART2_MAP[states.indexOf("current")];
  return (
    <Card className={className} data-testid="lessons-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0" lang="uz">
          <h2 className="text-body font-semibold">Darslar</h2>
          <p className="mt-0.5 text-label text-fg-muted">
            {progress === null
              ? "Part 2 darslari"
              : current
                ? `Part 2 · ${done} / ${PART2_MAP.length} tugallandi · keyingisi: ${current.label}${current.part ? ` (${current.part})` : ""}`
                : `Part 2 · hammasi tugallandi`}
          </p>
        </div>
        <PillButton href={mockLink("/learn", demo)} variant="quiet" className="shrink-0">
          Darslarni ochish
        </PillButton>
      </div>
    </Card>
  );
}
