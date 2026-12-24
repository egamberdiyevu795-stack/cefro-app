import { cx } from "./cx";

/** One bar in equal parts, `filled` of them blue. Decorative: the words or numbers beside it carry the meaning. */
export function SegmentBar({ filled, total, className }: { filled: number; total: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cx("flex gap-1", className)}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-well">
          {i < filled && <span className="bar-fill block h-full rounded-full bg-accent" style={{ animationDelay: `${i * 60}ms` }} />}
        </span>
      ))}
    </span>
  );
}
