"use client";

import { Icon, RollingNumber, SegmentBar } from "@/components/ds";
import { PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP } from "@/content/lesson-flow/map";
import { useLessonProgress } from "./LessonsMap";

const DOTS = [0, 45, 90, 135, 180, 225, 270, 315];

/**
 * The end of a lesson: a blue tick, one short burst, and how many of the part's lessons are now finished. `still`: the
 * student came back to a finished lesson, or prefers reduced motion, so nothing bursts.
 */
export function LessonDone({ owner, step, title, still }: { owner: string; step: string; title: string; still: boolean }) {
  const progress = useLessonProgress(owner);
  const map = [PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP].find((m) => m.some((l) => l.step === step));
  // This lesson counts even in the moment before it is stored (and in the demo, which stores nothing).
  const done = map?.filter((l) => l.step === step || progress?.done[l.step]).length ?? 0;
  return (
    <section className="lesson-pop rounded-card bg-card px-5 pb-6 pt-8 text-center shadow-card" data-testid="lesson-done">
      <span className="relative mx-auto flex size-16 items-center justify-center">
        {!still &&
          DOTS.map((a) => <span key={a} aria-hidden="true" className="burst-dot absolute size-1.5 rounded-full bg-accent" style={{ "--a": `${a}deg` } as React.CSSProperties} />)}
        <span className="check-pop relative flex size-16 items-center justify-center rounded-full bg-accent text-white">
          <Icon name="check" size={32} />
        </span>
      </span>
      <p className="mt-4 text-body font-semibold text-fg">{title}</p>
      {map && (
        <>
          <p className="mt-1 flex items-baseline justify-center gap-1.5">
            <RollingNumber value={String(done)} className="text-stat font-semibold tracking-[-0.03em] text-fg" />
            <span className="text-body text-fg-muted">/ {map.length} tugallandi</span>
          </p>
          <SegmentBar filled={done} total={map.length} className="mx-auto mt-4 max-w-64" />
        </>
      )}
    </section>
  );
}
