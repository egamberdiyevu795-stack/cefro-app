"use client";

import { Card, Icon, cx } from "@/components/ds";
import { DEFAULT_PLAN, PLAN_MAX, PLAN_PARTS, parsePlan, planText, scoreOfPlan, stepPlan, type PlanScore } from "@/domain/speaking/score-plan";
import type { ScoreLevel } from "@/domain/speaking/speaking-score";

// How hard each part is to score in, in the order of PLAN_PARTS. Approved with the drawing (Umid, 27 Dec, variant 5C).
const EFFORT = ["eng oson", "oson", "o’rtacha", "qiyin"] as const;
const LEVEL_LABEL: Record<ScoreLevel, string> = { "Below B1": "B1 dan past", B1: "B1", B2: "B2", C1: "C1" };

/** The scale's four zones; `width` is the share drawn (the zone below B1 is made shorter, nobody plans for it). */
const ZONES: { from: number; to: number; width: number; label: string }[] = [
  { from: 0, to: 38, width: 2, label: "" },
  { from: 38, to: 51, width: 3, label: "B1 · 38" },
  { from: 51, to: 65, width: 3, label: "B2 · 51" },
  { from: 65, to: 75, width: 3, label: "C1 · 65" },
];
const share = (zone: (typeof ZONES)[number], score: number) => Math.max(0, Math.min(1, (score - zone.from) / (zone.to - zone.from)));
const TOTAL_WIDTH = ZONES.reduce((sum, z) => sum + z.width, 0);

const STEP_BUTTON =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-well text-fg transition-[scale,background-color] duration-150 hover:bg-line enabled:active:scale-[0.94] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** How far the plan is from B2. "zaxira" is approved; the other two lines are DRAFT (Umid to approve). */
function spareLabel(spare: number): string {
  if (spare > 0) return `zaxira ${spare} ball`;
  return spare === 0 ? "B2 chegarasida" : `B2 ga yana ${-spare} ball`;
}

/**
 * Speakingga tanishtiruv, "Aqlli reja" (owner, 27 Dec, variant 5C): the student sets how many points to aim for in each
 * part, and the card under it shows at once the 0-75 score and level that makes. Kept as the lesson's answer ("5-4-3-3").
 */
export function ScorePlan({ value, disabled, onChange }: { value: string | undefined; disabled: boolean; onChange: (value: string) => void }) {
  const plan = parsePlan(value) ?? DEFAULT_PLAN;
  const total = scoreOfPlan(plan);
  return (
    <div className="lesson-pop space-y-3" data-testid="score-plan">
      <Card className="!pb-2.5">
        <h2 className="mb-2.5 text-title font-semibold tracking-[-0.01em]">B2 uchun ball rejangiz</h2>
        {PLAN_PARTS.map(({ part, max }, i) => (
          <div key={part} role="group" aria-label={`Part ${part}`} className="flex items-center justify-between gap-3 border-t border-line py-2" data-testid={`plan-part-${part}`}>
            <div className="min-w-0">
              <p className="text-body font-semibold">Part {part}</p>
              <p className="text-label text-fg-muted">{EFFORT[i]}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" className={STEP_BUTTON} disabled={disabled || plan[i] === 0} aria-label={`Part ${part}: 1 ball kam`} onClick={() => onChange(planText(stepPlan(plan, i, -1)))}>
                <Icon name="minus" size={18} />
              </button>
              <span className="w-5 text-center text-[1.3125rem] font-semibold tabular-nums" data-testid={`plan-points-${part}`}>
                {plan[i]}
              </span>
              <button type="button" className={STEP_BUTTON} disabled={disabled || plan[i] === max} aria-label={`Part ${part}: 1 ball ko’p`} onClick={() => onChange(planText(stepPlan(plan, i, 1)))}>
                <Icon name="plus" size={18} />
              </button>
              <span className="w-5 text-label text-fg-muted">/ {max}</span>
            </div>
          </div>
        ))}
      </Card>
      <Card data-testid="plan-total">
        {/* Read out after every tap, so the change is heard as well as seen. */}
        <div aria-live="polite" aria-atomic="true">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-baseline gap-1.5">
              <span className="text-stat font-semibold tracking-[-0.03em] tabular-nums" data-testid="plan-score">
                {total.score}
              </span>
              <span className="text-body text-fg-muted">/ 75 · {LEVEL_LABEL[total.level]}</span>
            </p>
            <span
              className={cx("shrink-0 rounded-full px-2.5 py-1 text-caption font-semibold", total.spare > 0 ? "bg-lime text-on-lime" : "bg-well text-fg")}
              data-testid="plan-spare"
            >
              {spareLabel(total.spare)}
            </span>
          </div>
          <p className="mt-1 text-label text-fg-muted">
            jami {total.raw} / {PLAN_MAX} ball
          </p>
        </div>
        <Scale total={total} />
        <p className="mt-4 text-label text-fg-muted">Bu faqat speaking bali. Sertifikat darajasi 4 ta ko’nikmaning o’rtachasidan chiqadi.</p>
      </Card>
    </div>
  );
}

/** The 0-75 scale with the level borders; the black line is the plan. The numbers above say the same, so it is only drawn. */
function Scale({ total }: { total: PlanScore }) {
  const at = (ZONES.reduce((sum, z) => sum + share(z, total.score) * z.width, 0) / TOTAL_WIDTH) * 100;
  const current = [...ZONES].reverse().find((z) => total.score >= z.from);
  return (
    <div className="relative mt-3 pt-[1.875rem]" aria-hidden="true">
      {/* The word stays inside the card at both ends; the line under it is always exact. */}
      <span className="absolute top-0 -translate-x-1/2 text-caption font-semibold transition-[left] duration-300 ease-out" style={{ left: `clamp(1.5rem, ${at}%, calc(100% - 1.5rem))` }}>
        maqsad
      </span>
      <span className="absolute top-[1.375rem] z-10 h-6 w-[3px] -translate-x-1/2 rounded-full bg-fg transition-[left] duration-300 ease-out" style={{ left: `${at}%` }} />
      <div className="flex gap-[3px]">
        {ZONES.map((z, i) => (
          <span key={z.from} className={cx("h-2 overflow-hidden bg-well", i === 0 && "rounded-l-full", i === ZONES.length - 1 && "rounded-r-full")} style={{ flex: z.width }}>
            <span className="block h-full bg-accent transition-[width] duration-300 ease-out" style={{ width: `${share(z, total.score) * 100}%` }} />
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
