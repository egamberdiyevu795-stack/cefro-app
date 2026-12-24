import { cx } from "./cx";

/**
 * A number whose digits roll in one after another when it appears or changes. Screen readers
 * (and tests) get it whole, once: the moving digits are drawn from an attribute, not text.
 */
export function RollingNumber({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cx("tabular-nums", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="inline-flex whitespace-pre">
        {[...value].map((char, i) => (
          <span key={`${i}-${char}`} data-char={char} className="digit-roll before:content-[attr(data-char)]" style={{ animationDelay: `${i * 40}ms` }} />
        ))}
      </span>
    </span>
  );
}
