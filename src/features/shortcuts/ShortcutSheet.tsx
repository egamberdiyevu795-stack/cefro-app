"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { cx } from "@/components/ds";
import type { PinnedTasks } from "@/features/lesson-flow/LessonPlayer";
import type { ExtraDetails, StartDetails } from "@/domain/part2/start-details";
import { PLACEHOLDER_COPY } from "@/content/lesson-flow/placeholder-copy";
import { getLessonFlow } from "@/content/lesson-flow";
import { LADDER } from "@/domain/part2/ladder";

/** The cards the sheet's screens pin (like the lesson page does), read when the sheet opens so the result page does not carry every task. */
async function pinnedTasksOf(step: string): Promise<PinnedTasks> {
  const { getSpeakingTask } = await import("@/content/speaking");
  const tasks: PinnedTasks = {};
  for (const screen of getLessonFlow(step)?.screens ?? []) {
    const ids = screen.pinnedFor ? LADDER.map((c) => c.taskId) : screen.pinned ? [screen.pinned.taskId] : [];
    for (const id of ids) {
      const task = getSpeakingTask(id);
      if (task) tasks[id] = { title: task.title, prompts: task.prompts };
    }
  }
  return tasks;
}

// The lesson player is large: it is fetched only when a student opens a practice sheet.
const LessonPlayer = dynamic(() => import("@/features/lesson-flow/LessonPlayer").then((m) => m.LessonPlayer), { ssr: false });

/**
 * “Mashq qilish” (decided 6 Dec, Umid): the shortcut's practice in a bottom sheet over the result.
 *  - Level 2 opens at half height (the result still visible behind it) with the shortcut's explanation and example.
 *  - When the student starts practising (recording, rounds) it grows to full height by itself, and stays full.
 *  - It has a close button (the top bar's ✕) and Escape, not only a swipe. It holds only the shortcut's 2–4 lesson
 *    screens, the last one a try of the same task; the last button closes it and the student is back on the same result.
 *  - Not inline in the scrolling result: recording, rounds and timers need the full screen.
 */
export function ShortcutSheet({ practiceStep, onClose }: { practiceStep: string; onClose: () => void }) {
  const [full, setFull] = useState(false);
  const [ready, setReady] = useState<{ tasks: PinnedTasks; details?: StartDetails; extras?: ExtraDetails } | null>(null);
  useEffect(() => {
    let live = true;
    // The cards the screens pin, and the student's own saved details (lessons 2–4 build the answer from them): a result in demo mode has none.
    const demo = new URLSearchParams(window.location.search).has("mock");
    const saved = demo
      ? Promise.resolve(null)
      : fetch("/api/account/part2-start", { cache: "no-store" })
          .then((r) => (r.ok ? (r.json() as Promise<{ details: StartDetails | null; extras: ExtraDetails }>) : null))
          .catch(() => null);
    void Promise.all([pinnedTasksOf(practiceStep), saved]).then(([tasks, s]) => live && setReady({ tasks, details: s?.details ?? undefined, extras: s?.extras }));
    return () => {
      live = false;
    };
  }, [practiceStep]);
  const panel = useRef<HTMLDivElement>(null);
  const practising = useCallback((on: boolean) => {
    if (on) setFull(true);
  }, []);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    // The page behind does not scroll while the sheet is open.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-fg/30" data-testid="shortcut-sheet" data-full={full ? "true" : "false"}>
      {/* A tap outside the sheet closes it too, but never once the student is practising (a recording is not lost by a stray tap). */}
      <button type="button" aria-label={PLACEHOLDER_COPY.shortcutClose} tabIndex={-1} className="absolute inset-0 cursor-default" onClick={() => !full && onClose()} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Mashq qilish"
        tabIndex={-1}
        className={cx(
          "relative w-full max-w-xl overflow-hidden bg-page shadow-card outline-none transition-[height,border-radius] duration-300 motion-reduce:transition-none",
          full ? "h-dvh rounded-none" : "h-[50dvh] rounded-t-2xl",
        )}
      >
        {ready && (
        <LessonPlayer
          step={practiceStep}
          owner="shortcut"
          intro={{ exam: { kind: "none" } }}
          tasks={ready.tasks}
          initialDetails={ready.details}
          initialExtras={ready.extras}
          nextHref="#"
          exitHref="#"
          embedded={{ onClose, onPractising: practising, closeLabel: PLACEHOLDER_COPY.shortcutBack, exitLabel: PLACEHOLDER_COPY.shortcutClose }}
        />
        )}
      </div>
    </div>
  );
}
