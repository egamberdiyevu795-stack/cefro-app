"use client";

import { Card, PillButton } from "@/components/ds";
import { PART12_MAP, PART2_MAP, mapStates } from "@/content/lesson-flow/map";
import { mockLink } from "@/features/demo/demo-mode";
import type { LessonProgress } from "@/domain/lessons/progress";
import { useLessonProgress } from "./LessonsMap";

/** DRAFT (Claude, 9 Dec), waiting for Umid's approval: the line under the card before the first mock. */
export const START_HERE_LINE = "Qayerdan boshlashni bilmasangiz, Part 1.2 dan boshlang.";

/**
 * Home: the way into "Darslar" (the lessons map), with how far the student is in one course.
 * `startHere` (no mock yet; Umid, 9 Dec): the Part 1.2 course, which is B1 like most students and ends with the free scored
 * test, plus a "not sure where to start" line. After the first mock: Part 2, as before (the result recommends by the biggest fix).
 */
export function LessonsCard({ owner, demo, className, server, startHere = false }: { owner: string; demo: boolean; className?: string; server?: LessonProgress; startHere?: boolean }) {
  const progress = useLessonProgress(owner, server);
  const map = startHere ? PART12_MAP : PART2_MAP;
  const part = startHere ? "Part 1.2" : "Part 2";
  const states = mapStates(progress?.done ?? {}, map);
  const done = states.filter((s) => s === "done").length;
  const current = map[states.indexOf("current")];
  return (
    <Card className={className} data-testid="lessons-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0" lang="uz">
          <h2 className="text-body font-semibold">Darslar</h2>
          <p className="mt-0.5 text-label text-fg-muted">
            {progress === null
              ? `${part} darslari`
              : current
                ? `${part} · ${done} / ${map.length} tugallandi · keyingisi: ${current.label}${current.part ? ` (${current.part})` : ""}`
                : `${part} · hammasi tugallandi`}
          </p>
          {startHere && <p className="mt-1 text-label text-fg">{START_HERE_LINE}</p>}
        </div>
        <PillButton href={mockLink(startHere ? "/learn?part=1.2" : "/learn", demo)} variant="quiet" className="shrink-0">
          Darslarni ochish
        </PillButton>
      </div>
    </Card>
  );
}
