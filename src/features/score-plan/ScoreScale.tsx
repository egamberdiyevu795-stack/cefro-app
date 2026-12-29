import { cx } from "@/components/ds/cx";

/** The scale's four zones; `width` is the share drawn (the zone below B1 is made shorter, nobody plans for it). */
const ZONES: { from: number; to: number; width: number; label: string }[] = [
  { from: 0, to: 38, width: 2, label: "" },
  { from: 38, to: 51, width: 3, label: "B1 · 38" },
  { from: 51, to: 65, width: 3, label: "B2 · 51" },
  { from: 65, to: 75, width: 3, label: "C1 · 65" },
];
const share = (zone: (typeof ZONES)[number], score: number) => Math.max(0, Math.min(1, (score - zone.from) / (zone.to - zone.from)));
const TOTAL_WIDTH = ZONES.reduce((sum, z) => sum + z.width, 0);

/**
 * The 0-75 speaking scale with the level borders (Umid's drawing 5C, 27 Dec): blue up to `score`, a black line at `mark`.
 * One scale for the plan and the mock result. The numbers beside it say the same, so it is only drawn.
 */
export function ScoreScale({ score, mark, label }: { score: number; mark: number; label: string }) {
  const at = (ZONES.reduce((sum, z) => sum + share(z, mark) * z.width, 0) / TOTAL_WIDTH) * 100;
  const current = [...ZONES].reverse().find((z) => score >= z.from);
  return (
    <div className="relative mt-3 pt-[1.875rem]" aria-hidden="true">
      {/* The word stays inside the card at both ends; the line under it is always exact. */}
      <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-caption font-semibold transition-[left] duration-300 ease-out" style={{ left: `clamp(${label.length * 0.22 + 0.2}rem, ${at}%, calc(100% - ${label.length * 0.22 + 0.2}rem))` }}>
        {label}
      </span>
      <span className="absolute top-[1.375rem] z-10 h-6 w-[3px] -translate-x-1/2 rounded-full bg-fg transition-[left] duration-300 ease-out" style={{ left: `${at}%` }} />
      <div className="flex gap-[3px]">
        {ZONES.map((z, i) => (
          <span key={z.from} className={cx("h-2 overflow-hidden bg-well", i === 0 && "rounded-l-full", i === ZONES.length - 1 && "rounded-r-full")} style={{ flex: z.width }}>
            <span className="block h-full bg-accent transition-[width] duration-300 ease-out" style={{ width: `${share(z, score) * 100}%` }} />
          </span>
        ))}
      </div>
      <div className="mt-2 flex gap-[3px] text-caption">
        {ZONES.map((z) => (
          <span key={z.from} className={z === current ? "font-semibold text-fg" : "text-fg-muted"} style={{ flex: z.width }}>
            {z.label}
          </span>
        ))}
      </div>
    </div>
  );
}
