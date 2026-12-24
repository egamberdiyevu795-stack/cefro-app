import { cx } from "./cx";

const R = 55;
const LENGTH = 2 * Math.PI * R;

/** A ring that fills as time passes, with the clock inside. `tone` "time" (orange) while recording, "quiet" while preparing. */
export function TimeRing({ value, label, tone = "time", className, children }: { value: number; label: string; tone?: "time" | "quiet"; className?: string; children: React.ReactNode }) {
  const share = Math.max(0, Math.min(1, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      className={cx("relative flex size-28 shrink-0 items-center justify-center", className)}
    >
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={R} fill="none" strokeWidth="8" className="stroke-well" />
        <circle
          cx="60"
          cy="60"
          r={R}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - share)}
          className={cx("transition-[stroke-dashoffset] duration-300", tone === "time" ? "stroke-time" : "stroke-accent", share === 0 && "opacity-0")}
        />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}
