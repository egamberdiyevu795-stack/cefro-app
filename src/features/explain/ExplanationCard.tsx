"use client";

import { useState } from "react";
import { Card, CardHeader, cx, styles } from "@/components/ds";
import { EXPLAIN_COPY } from "./copy";
import { LessonAction } from "./LessonAction";
import { PillButton } from "@/components/ds";
import { focusLessonHref } from "./href";
import { lessonLine } from "./lesson-rule";
import { QUICK_WIN_UI } from "./quick-win-copy";
import type { Explanation, Reason } from "./types";
import { WrongFlag } from "./WrongFlag";
import { BetterCard, Diagnosis, MoreCard, PhraseDeck } from "./NextStep";
import { sayOf, teacherReportOf } from "./teacher-report";

/**
 * "Nega X, Y emas?" (Umid, 6 Dec): replaces the generic biggest fix on a part's own result page. Strengths first (the
 * student's own quote), then at most two reasons that cost points (rule, own quote, one fix line, a lesson button, the
 * model answer behind a tap, "Bu noto’g’ri"), then the ladder line. Reads only the stored result.
 */
/** The most quick wins and lessons a part page shows (docs/quick-wins.md); the mock page shows one of each. */
export const PART_QUICK_WINS_SHOWN = 3;
export const PART_LESSONS_SHOWN = 2;

export function ExplanationCard({
  explanation,
  attemptId = null,
  demo = false,
  taskId = null,
  quickWins = false,
  retry = null,
  retryNote = null,
  diagnosisAbove = false,
  aiText = true,
}: {
  /** Under the retry button: how many checks are left. */
  retryNote?: string | null;
  /** The score card above already holds the diagnosis (the result pages): it is not said twice. */
  diagnosisAbove?: boolean;
  explanation: Explanation;
  attemptId?: string | null;
  demo?: boolean;
  taskId?: string | null;
  /** QUICK_WINS: the teacher report (main problem, the others collapsed, lessons by the lesson rule) above the explanation. */
  quickWins?: boolean;
  /** The teacher report's "Qayta topshirish". */
  retry?: string | (() => void) | null;
  /** Use the model's Uzbek advice when the stored result has it (the server sends it only with TEACHER_REPORT_AI_TEXT on). */
  aiText?: boolean;
}) {
  const { title } = explanation;
  if (!title) return null;
  const report = quickWins ? teacherReportOf(explanation, { demo, aiText }) : null;
  if (!report) return <ExplanationBody explanation={explanation} attemptId={attemptId} demo={demo} taskId={taskId} quickWins={quickWins} />;
  // The report says why and what to do; "Nega X, Y emas?" under it said it again, in other words (removed 26 Dec, Umid).
  // What it had and the report does not is the short practice of a fix ("Mashq qilish"): that stays.
  const practice = explanation.reasons.find((r) => r.shortcut);
  return (
    <div className="grid grid-cols-1 gap-4">
      {!diagnosisAbove && (
        <Card>
          <Diagnosis report={report} />
        </Card>
      )}
      <PhraseDeck say={sayOf(report)} />
      <BetterCard report={report} retry={retry} retryNote={retryNote} />
      <MoreCard report={report} practice={practice && <LessonAction reason={practice} demo={demo} taskId={taskId} lessonButton={false} />} />
    </div>
  );
}

/** "Nega X, Y emas?": strengths, the reasons that cost points, the ladder (and, without a teacher report, the quick wins and lessons). */
function ExplanationBody({ explanation, attemptId, demo, taskId, quickWins }: { explanation: Explanation; attemptId: string | null; demo: boolean; taskId: string | null; quickWins: boolean }) {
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
              </li>
            ))}
          </ul>
        </section>
      )}
      {reasons.length > 0 && <p className="text-caption font-semibold text-fg-muted">{EXPLAIN_COPY.reasonsTitle}</p>}
      <ol className="mt-2 space-y-5" data-testid="explanation-reasons">
        {reasons.map((reason) => (
          <ReasonItem key={reason.kind} reason={reason} part={analysis.part} band={analysis.band} attemptId={attemptId} demo={demo} taskId={taskId} lessonButton={!quickWins} />
        ))}
      </ol>
      {quickWins && <QuickWinsBlock explanation={explanation} demo={demo} />}
      {ladder && (
        <p className="mt-5 border-t border-line pt-4 text-body text-fg" data-testid="explanation-ladder">
          {ladder.text}
        </p>
      )}
    </Card>
  );
}

function ReasonItem({ reason, part, band, attemptId, demo, taskId, lessonButton }: { reason: Reason; part: string; band: number; attemptId: string | null; demo: boolean; taskId: string | null; lessonButton: boolean }) {
  const [showModel, setShowModel] = useState(false);
  return (
    <li data-reason={reason.kind} className="grid gap-2">
      {reason.rule && (
        <p className="text-body font-semibold text-fg" data-testid="reason-rule">
          {reason.rule}
        </p>
      )}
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
      <LessonAction reason={reason} demo={demo} taskId={taskId} lessonButton={lessonButton} />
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

/** "Tezkor yutuqlar" (up to 3, biggest gain first) and "Dars" (up to 2, by the lesson rule): the part's two things, never mixed. */
function QuickWinsBlock({ explanation, demo }: { explanation: Explanation; demo: boolean }) {
  const { quickWins, lessons, analysis } = explanation;
  const partLabel = `Part ${analysis.part}`;
  return (
    <div className="mt-5 grid gap-4 border-t border-line pt-4" data-testid="quick-wins-block">
      <section data-testid="quick-wins">
        <p className="text-caption font-semibold text-fg-muted">{QUICK_WIN_UI.quickWinsTitle}</p>
        {quickWins.length === 0 ? (
          <p className="mt-2 text-body text-fg" data-testid="quick-wins-none">
            {QUICK_WIN_UI.none}
          </p>
        ) : (
          <ul className="mt-2 grid gap-4">
            {quickWins.slice(0, PART_QUICK_WINS_SHOWN).map((q) => (
              <li key={`${q.id}-${q.question ?? 0}`} data-quick-win={q.id} className="grid gap-2">
                <p className="text-body font-semibold text-fg">{q.text}</p>
                {q.quote && <blockquote className="border-l-2 border-line pl-3 text-body text-fg">{q.quote}</blockquote>}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section data-testid="lessons">
        <p className="text-caption font-semibold text-fg-muted">{QUICK_WIN_UI.lessonTitle}</p>
        <ul className="mt-2 grid gap-3">
          {lessons.slice(0, PART_LESSONS_SHOWN).map((l) => (
            <li key={l.step} data-step={l.step} data-kind={l.kind} className="grid gap-2">
              <p className="text-body text-fg">{lessonLine(l.kind, partLabel)}</p>
              <PillButton href={focusLessonHref(analysis.part, l.step, demo)} variant="quiet" icon="book" className="w-full sm:w-auto" label={l.title}>
                {l.title}
              </PillButton>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
