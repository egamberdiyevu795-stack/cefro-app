"use client";

import Link from "next/link";
import { Card, CardHeader, Icon, cx, styles } from "@/components/ds";
import { EXPLAIN_COPY } from "./copy";
import { partLessonsHref } from "./href";
import { LessonAction } from "./LessonAction";
import type { Plan } from "./plan";
import { WrongFlag } from "./WrongFlag";

/**
 * "Sizning rejangiz" (Umid, 6 Dec) at the top of a full mock result. Good parts are ticked and have no lesson. Weak parts follow in
 * the fastest-gain order: "X -> Y mumkin", one reason line, the part's shortcut card or binding-cap lesson, and a link to the
 * part's lessons. Under it, the raw points to the next level ("B2 gacha 4 ball").
 */
export function PlanCard({ plan, mockId, demo = false }: { plan: Plan; mockId: string; demo?: boolean }) {
  return (
    <Card aria-labelledby="mock-plan-title" data-testid="mock-plan" className="lg:col-span-2">
      <CardHeader id="mock-plan-title" title={EXPLAIN_COPY.plan.title} />
      {plan.next && (
        <p className="-mt-1 mb-3 text-lead font-medium text-fg" data-testid="plan-next">
          {EXPLAIN_COPY.plan.nextLevel(plan.next.level, plan.next.points)}
        </p>
      )}
      {plan.good.length > 0 && (
        <ul className="mb-4 grid gap-1" data-testid="plan-good">
          {plan.good.map((g) => (
            <li key={g.part} data-part={g.part} className="flex items-center gap-2 text-body text-fg">
              <Icon name="check" size={16} className="text-fg-subtle" />
              <span>{EXPLAIN_COPY.plan.goodPart(g.partLabel, g.band)}</span>
            </li>
          ))}
        </ul>
      )}
      <ol className="grid gap-5" data-testid="plan-steps">
        {plan.steps.map((step, i) => (
          <li key={step.part} data-part={step.part} className="grid gap-2 border-t border-line pt-4 first:border-t-0 first:pt-0">
            <p className="text-caption font-semibold text-fg-muted">{EXPLAIN_COPY.plan.stepLabel(i + 1)}</p>
            <p className="text-body font-semibold text-fg">
              {step.partLabel}
              {step.possible !== null && (
                <span className="ml-2 font-medium" data-testid="plan-possible">
                  {EXPLAIN_COPY.plan.possible(step.band, step.possible)}
                </span>
              )}
            </p>
            {step.reason && (
              <p className="text-body text-fg" data-testid="plan-reason">
                {step.reason.rule}
              </p>
            )}
            {step.reason ? <LessonAction reason={step.reason} demo={demo} /> : null}
            <div className="flex flex-wrap items-center gap-x-4">
              <Link
                href={partLessonsHref(step.part, demo)}
                data-testid="plan-lessons"
                className={cx("inline-flex min-h-11 items-center text-label font-medium text-fg underline underline-offset-2", styles.FOCUS_RING)}
              >
                {EXPLAIN_COPY.plan.lessonsLink(step.partLabel)}
              </Link>
              {step.reason && <WrongFlag part={step.part} kind={step.reason.kind} band={step.band} attemptId={mockId} />}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
