"use client";

import { useState } from "react";
import { Card, CardHeader, cx, styles } from "@/components/ds";
import { EXPLAIN_COPY } from "./copy";
import { LessonAction } from "./LessonAction";
import type { Explanation, Reason } from "./types";
import { WrongFlag } from "./WrongFlag";

/**
 * "Nega X, Y emas?" (Umid, 6 Dec): replaces the generic biggest fix on a part's own result page. Strengths first (the
 * student's own quote), then at most two reasons that cost points (rule, own quote, one fix line, a lesson button, the
 * model answer behind a tap, "Bu noto’g’ri"), then the ladder line. Reads only the stored result.
 */
export function ExplanationCard({ explanation, attemptId = null, demo = false, taskId = null }: { explanation: Explanation; attemptId?: string | null; demo?: boolean; taskId?: string | null }) {
  const { title, strengths, reasons, ladder, analysis } = explanation;
  if (!title) return null;
  return (
    <Card aria-labelledby={`explain-title-${analysis.part}`} data-testid="explanation">
      <CardHeader id={`explain-title-${analysis.part}`} title={EXPLAIN_COPY.title(title.band, title.above)} />
      {strengths.length > 0 && (
        <section className="mb-4" data-testid="explanation-strengths">
          <p className="text-caption font-semibold text-fg-muted">{EXPLAIN_COPY.strengthsTitle}</p>
          <ul className="mt-2 space-y-2">
            {strengths.slice(0, 2).map((s) => (
              <li key={`${s.feature}-${s.quote}`}>
                <blockquote className="border-l-2 border-line pl-3 text-body text-fg">{s.quote}</blockquote>
                <p className="mt-1 text-label text-fg-muted">{s.note}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {reasons.length > 0 && <p className="text-caption font-semibold text-fg-muted">{EXPLAIN_COPY.reasonsTitle}</p>}
      <ol className="mt-2 space-y-5" data-testid="explanation-reasons">
        {reasons.map((reason) => (
          <ReasonItem key={reason.kind} reason={reason} part={analysis.part} band={analysis.band} attemptId={attemptId} demo={demo} taskId={taskId} />
        ))}
      </ol>
      {ladder && (
        <p className="mt-5 border-t border-line pt-4 text-body text-fg" data-testid="explanation-ladder">
          {ladder.text}
        </p>
      )}
    </Card>
  );
}

function ReasonItem({ reason, part, band, attemptId, demo, taskId }: { reason: Reason; part: string; band: number; attemptId: string | null; demo: boolean; taskId: string | null }) {
  const [showModel, setShowModel] = useState(false);
  return (
    <li data-reason={reason.kind} className="grid gap-2">
      <p className="text-body font-semibold text-fg" data-testid="reason-rule">
        {reason.rule}
      </p>
      {reason.counts && (
        <p className="text-body text-fg" data-testid="reason-counts">
          {EXPLAIN_COPY.coverageCounts(reason.counts)}
        </p>
      )}
      {reason.quote && (
        <div data-testid="reason-quote">
          <p className="text-caption font-semibold text-fg-muted">{reason.quote.label}</p>
          <blockquote className="mt-1 border-l-2 border-line pl-3 text-body text-fg">{reason.quote.text}</blockquote>
        </div>
      )}
      <p className="text-body text-fg" data-testid="reason-fix">
        {reason.fix}
      </p>
      <LessonAction reason={reason} demo={demo} taskId={taskId} />
      {reason.modelAnswer && (
        <div>
          <button
            type="button"
            aria-expanded={showModel}
            data-testid="reason-model-toggle"
            className={cx("min-h-11 text-label font-medium text-fg underline underline-offset-2", styles.FOCUS_RING)}
            onClick={() => setShowModel((v) => !v)}
          >
            {showModel ? EXPLAIN_COPY.modelAnswerHide : EXPLAIN_COPY.modelAnswer}
          </button>
          {showModel && (
            <p className="mt-1 text-body text-fg" data-testid="reason-model">
              {reason.modelAnswer}
            </p>
          )}
        </div>
      )}
      <WrongFlag part={part} kind={reason.kind} band={band} attemptId={attemptId} />
    </li>
  );
}
