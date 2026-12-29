"use client";

import { Card, Icon, cx } from "@/components/ds";
import { DEFAULT_PLAN, PLAN_MAX, PLAN_PARTS, parsePlan, planText, scoreOfPlan, stepPlan } from "@/domain/speaking/score-plan";
import { ScoreScale } from "@/features/score-plan/ScoreScale";
import type { ScoreLevel } from "@/domain/speaking/speaking-score";

// How hard each part is to score in, in the order of PLAN_PARTS. Approved with the drawing (Umid, 27 Dec, variant 5C).
const EFFORT = ["eng oson", "oson", "o’rtacha", "qiyin"] as const;
const LEVEL_LABEL: Record<ScoreLevel, string> = { "Below B1": "B1 dan past", B1: "B1", B2: "B2", C1: "C1" };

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
        <ScoreScale score={total.score} mark={total.score} label="maqsad" />
        <p className="mt-4 text-label text-fg-muted">Bu faqat speaking bali. Sertifikat darajasi 4 ta ko’nikmaning o’rtachasidan chiqadi.</p>
      </Card>
    </div>
  );
}
