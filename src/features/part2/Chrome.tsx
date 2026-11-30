"use client";

import { Card, ProgressBar, cx } from "@/components/ds";
import { EXAM_SECONDS, TRACKER, formatClock } from "@/domain/part2/answer";

/** The small START / MIDDLE / END tracker on every lesson screen. `stage` is the stage being learned (null: none yet). */
export function Tracker({ stage, learned }: { stage: (typeof TRACKER)[number] | null; learned: readonly (typeof TRACKER)[number][] }) {
  return (
    <ol className="flex gap-1.5" aria-label="Answer progress" data-testid="tracker">
      {TRACKER.map((t) => {
        const done = learned.includes(t);
        return (
          <li
            key={t}
            aria-current={stage === t ? "step" : undefined}
            className={cx(
              "flex-1 rounded-full px-2 py-1 text-center text-caption font-semibold",
              done ? "bg-success-soft text-fg" : stage === t ? "bg-brand-soft text-brand" : "bg-well text-fg-muted",
            )}
          >
            {t}
            {done && <span className="sr-only"> (learned)</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** The 2-minute timer bar: how much of the 2:00 the learned parts cover (estimate; real seconds come from recordings). */
export function TimerBar({ covered, label }: { covered: number; label?: string }) {
  return (
    <div data-testid="timer-bar">
      <div className="mb-1 flex items-baseline justify-between text-caption text-fg-muted">
        <span>{label ?? "Your 2 minutes"}</span>
        <span>
          about {formatClock(Math.min(covered, EXAM_SECONDS))} of {formatClock(EXAM_SECONDS)}
        </span>
      </div>
      <ProgressBar value={covered / EXAM_SECONDS} label="How much of your 2 minutes is covered" />
    </div>
  );
}

/** Kapi talks. One message per bubble: a friend, not a table. */
export function Kapi({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cx("flex items-start gap-2.5", className)} data-testid="kapi">
      <span aria-hidden="true" className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-well text-body font-semibold text-fg">K</span>
      <div className="min-w-0 rounded-card bg-well p-3 text-body text-fg">{children}</div>
    </div>
  );
}

export function Step({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <Card aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-title font-medium tracking-[-0.01em] text-fg">
        {title}
      </h2>
      <div className="space-y-3">{children}</div>
    </Card>
  );
}
