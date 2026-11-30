"use client";

import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import type { LessonStats, RoundStats } from "@/domain/part2/round-log";

/** Adds up the rounds of the lesson on screen, for the "lesson done" log (time, peeks, retries). */
interface Accumulator {
  add(stats: RoundStats): void;
  /** Totals so far; `ms` is the time since the lesson opened. */
  snapshot(lesson: string): LessonStats;
}

const Ctx = createContext<Accumulator | null>(null);

export function LessonStatsProvider({ children }: { children: React.ReactNode }) {
  const state = useRef({ peeks: 0, retries: 0, rounds: 0, openedAt: 0 });
  const value = useMemo<Accumulator>(
    () => ({
      add(stats) {
        state.current.peeks += stats.peeks;
        state.current.retries += stats.retries;
        state.current.rounds += 1;
      },
      snapshot(lesson) {
        const s = state.current;
        if (!s.openedAt) s.openedAt = performance.now();
        return { lesson, ms: performance.now() - s.openedAt, peeks: s.peeks, retries: s.retries, rounds: s.rounds };
      },
    }),
    [],
  );
  // The clock starts when the lesson appears in the browser.
  useEffect(() => {
    state.current.openedAt = performance.now();
  }, []);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLessonStats(): Accumulator {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLessonStats outside LessonStatsProvider");
  return v;
}
