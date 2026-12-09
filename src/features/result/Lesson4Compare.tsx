"use client";

import { useEffect, useState } from "react";
import { LESSON4_TASK_ID, decodeFull, firstCount, patternCount, type FullResult } from "@/content/lesson-flow/part1-2-pieces";
import { readStore } from "@/features/lesson-flow/progress";

/**
 * Part 1.2 lesson 7, no earlier scored attempt: the AI score stands next to what lesson 4's free check found (kept in this
 * browser with the finished lesson). Without lesson 4's result in this browser only the score shows.
 */
export function Lesson4Compare({ owner, score }: { owner: string | null; score: string | null }) {
  const [before, setBefore] = useState<FullResult | null>(null);
  useEffect(() => {
    if (!owner) return;
    // The student's own browser storage: known only after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBefore(decodeFull(readStore(owner).finishedResults?.["part-1-2-lesson-4"]?.answers?.[LESSON4_TASK_ID]));
  }, [owner]);
  if (!score && !before) return null;
  return (
    <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-body" data-testid="lesson7-compare-lesson4">
      {score && (
        <>
          <dt className="text-fg-muted">AI baho</dt>
          <dd className="font-semibold tabular-nums" data-testid="lesson7-ai-score">
            {score}
          </dd>
        </>
      )}
      {before && (
        <>
          <dt className="col-span-2 pt-2 text-label font-semibold text-fg-muted">4-dars (tuzilma tekshiruvi)</dt>
          <dt className="text-fg-muted">Ikkala rasm</dt>
          <dd className="tabular-nums">{before.pic.both ? "✓" : "–"}</dd>
          <dt className="text-fg-muted">To’g’ri qolip</dt>
          <dd className="tabular-nums">{patternCount(before)} / 2</dd>
          <dt className="text-fg-muted">Birinchi gapda javob</dt>
          <dd className="tabular-nums">{firstCount(before)} / 2</dd>
          <dt className="text-fg-muted">Yaxshiroq so’zlar</dt>
          <dd className="tabular-nums">{before.pic.words} ta</dd>
        </>
      )}
    </dl>
  );
}
