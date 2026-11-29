import type { ShapeState } from "@/content/lesson-flow";
import { cx } from "@/components/ds";

/** The faceless symbol that carries the state (concept G, adapted to the design system; no creature, no face). */
const LABELS: Record<ShapeState, string> = {
  calm: "Tayyor",
  correct: "To’g’ri",
  mistake: "Xato",
  waiting: "Kutish",
};

/** A 12-point rounded burst. */
const BURST = Array.from({ length: 24 }, (_, i) => {
  const r = i % 2 === 0 ? 44 : 34;
  const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
}).join(" ");

export function LessonShape({ state, size = 80, big = false }: { state: ShapeState; size?: number; big?: boolean }) {
  const px = big ? Math.round(size * 1.5) : size;
  return (
    <div data-testid="lesson-shape" data-state={state} role="img" aria-label={LABELS[state]} className="flex items-center justify-center" style={{ width: px, height: px }}>
      {state === "calm" && (
        <div
          key="calm"
          className="lesson-breathe size-[72%]"
          style={{ backgroundImage: "radial-gradient(circle at 35% 30%, var(--color-radar-core), var(--color-radar-edge))" }}
        />
      )}
      {state === "correct" && (
        <svg key="correct" viewBox="0 0 100 100" className="lesson-burst size-full" aria-hidden="true">
          <polygon points={BURST} fill="var(--color-good)" stroke="var(--color-good)" strokeWidth="8" strokeLinejoin="round" />
          <polygon points={BURST} fill="none" stroke="var(--color-fg)" strokeWidth="2" strokeLinejoin="round" />
          <path d="m34 51 11 11 21-24" fill="none" stroke="var(--color-fg)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {state === "mistake" && (
        <svg key="mistake" viewBox="0 0 100 100" className="lesson-flicker size-full" aria-hidden="true">
          <path d="M50 6c3 18 30 27 30 54a30 30 0 0 1-60 0c0-14 8-20 12-32 6 6 10 2 12-8 2-6 4-10 6-14Z" fill="var(--color-mark)" />
          <path d="M50 30v26" stroke="var(--color-on-primary)" strokeWidth="8" strokeLinecap="round" />
          <circle cx="50" cy="72" r="5" fill="var(--color-on-primary)" />
        </svg>
      )}
      {state === "waiting" && (
        <svg key="waiting" viewBox="0 0 100 100" className="lesson-sink size-full" aria-hidden="true">
          <path d="M50 10C50 10 22 44 22 64a28 28 0 0 0 56 0C78 44 50 10 50 10Z" fill="var(--color-fg-subtle)" />
          <g fill="var(--color-on-primary)">
            <circle cx="38" cy="64" r="4.5" />
            <circle cx="50" cy="64" r="4.5" />
            <circle cx="62" cy="64" r="4.5" />
          </g>
        </svg>
      )}
    </div>
  );
}

/** Slowly drifting clouds behind the lesson: only the radar blues (#2f7bff → #d9ecff), the gradient the system allows. */
export function LivingBackground({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cx("pointer-events-none absolute inset-0 overflow-hidden bg-shell", className)}>
      <div className="lesson-drift-a absolute -left-1/4 -top-1/4 size-[70vmax] rounded-full bg-radar-core/20 blur-3xl" />
      <div className="lesson-drift-b absolute -bottom-1/3 -right-1/4 size-[80vmax] rounded-full bg-radar-edge blur-3xl" />
      <div className="lesson-drift-b absolute left-1/3 top-1/3 size-[40vmax] rounded-full bg-radar-core/10 blur-3xl" />
    </div>
  );
}
