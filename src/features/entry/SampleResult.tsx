import { Card, SegmentBar } from "@/components/ds";
import { HOME_SAMPLE } from "./content";

/** Each piece arrives after the one before it (CSS only, so the page stays static); all at once under "reduce motion". */
const after = (ms: number) => ({ animationDelay: `${ms}ms` });

/**
 * The home page's picture of the product: what a student gets back. A made-up example and labelled so ("Namuna natija"):
 * the student's own sentence, the same sentence one step stronger with the change marked, and the score of each.
 */
export function SampleResult() {
  const s = HOME_SAMPLE;
  return (
    <Card aria-label={s.label} data-testid="home-sample">
      <p className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-label font-semibold text-accent-strong">{s.label}</span>
        <span className="text-label text-fg-muted">{s.topic}</span>
      </p>
      <p className="mt-4 text-label text-fg-muted">{s.saidLabel}</p>
      <p className="mt-1 text-body text-fg" lang="en">
        “{s.said[0]}
        <span className="underline decoration-mark decoration-2 underline-offset-4">{s.said[1]}</span>.”
      </p>
      <div className="lesson-pop mt-4 rounded-tile bg-well p-3.5" style={after(700)}>
        <p className="text-label text-fg-muted">{s.betterLabel}</p>
        <p className="mt-1 text-body text-fg" lang="en">
          “{s.better[0]}
          <strong className="font-semibold">{s.better[1]}</strong>.”
        </p>
      </div>
      <p className="lesson-pop mt-4 flex items-baseline gap-2" style={after(1300)}>
        <span className="text-title font-medium text-fg-muted">{s.scoreWord} {s.from}</span>
        <span aria-hidden="true" className="text-title text-fg-muted">→</span>
        <span className="text-stat font-semibold tracking-[-0.03em] text-fg">{s.to}</span>
      </p>
      <SegmentBar filled={s.to} total={s.max} className="mt-3" />
    </Card>
  );
}
