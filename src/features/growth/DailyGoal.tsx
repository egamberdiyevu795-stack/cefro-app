"use client";

import { useEffect, useState } from "react";
import { cx } from "@/components/ds";
import { DAILY_GOAL, DAILY_GOAL_KEY, localDate, parseGoalDay, recordLesson } from "./daily-goal";
import { growthEvent } from "./events";

/**
 * Approved by Umid, 27 Dec.
 */
export const DAILY_GOAL_COPY = {
  title: `Bugungi maqsad: ${DAILY_GOAL} ta dars`,
  left: (n: number) => `Yana ${n} ta dars qoldi.`,
  reached: "Bugungi maqsad bajarildi! 🎉",
  reachedSub: `Ertaga yana ${DAILY_GOAL} ta dars bilan davom eting.`,
  beyond: (n: number) => `Bugun ${n} ta dars tugatdingiz. Zo‘r!`,
} as const;

/**
 * The day's goal under a finished lesson (daily-goal.ts): three dots and one line, read at the moment the student decides
 * whether to go on. Counted on the device; shows nothing before it has read the count (no jump: it is the last thing in
 * the lesson's messages).
 */
export function DailyGoal({ step, count: counts }: { step: string; /** False: the student came back to a finished lesson; today's count shows but does not grow. */ count: boolean }) {
  const [state, setState] = useState<{ count: number; justReached: boolean } | null>(null);

  useEffect(() => {
    let stored = null;
    try {
      stored = parseGoalDay(window.localStorage.getItem(DAILY_GOAL_KEY));
    } catch {
      // Storage refused (private mode, some in-app browsers): count this lesson alone.
    }
    if (!counts) {
      const today = stored?.date === localDate(new Date()) ? stored.steps.length : 0;
      const later = window.setTimeout(() => setState(today > 0 ? { count: today, justReached: false } : null), 0);
      return () => window.clearTimeout(later);
    }
    const progress = recordLesson(stored, step);
    try {
      window.localStorage.setItem(DAILY_GOAL_KEY, JSON.stringify(progress.day));
    } catch {
      // Same: nothing to keep.
    }
    if (progress.justReached) growthEvent("daily_goal_reached", { lessons: progress.count, step });
    const timer = window.setTimeout(() => setState({ count: progress.count, justReached: progress.justReached }), 0);
    return () => window.clearTimeout(timer);
  }, [step, counts]);

  if (!state) return null;
  const { count } = state;
  const done = count >= DAILY_GOAL;
  return (
    <div className="lesson-pop rounded-card bg-card px-5 py-4 shadow-card" data-testid="daily-goal" data-count={count} role="status">
      <div className="flex items-center justify-between gap-3">
        <p className="text-body font-semibold text-fg">{done ? DAILY_GOAL_COPY.reached : DAILY_GOAL_COPY.title}</p>
        <span className="flex shrink-0 items-center gap-1.5" role="img" aria-label={`${Math.min(count, DAILY_GOAL)}/${DAILY_GOAL}`}>
          {Array.from({ length: DAILY_GOAL }, (_, i) => (
            <span key={i} className={cx("size-2.5 rounded-full", i < count ? "bg-accent" : "bg-line")} />
          ))}
        </span>
      </div>
      <p className="mt-1 text-label text-fg-muted">
        {count < DAILY_GOAL ? DAILY_GOAL_COPY.left(DAILY_GOAL - count) : count === DAILY_GOAL ? DAILY_GOAL_COPY.reachedSub : DAILY_GOAL_COPY.beyond(count)}
      </p>
    </div>
  );
}
