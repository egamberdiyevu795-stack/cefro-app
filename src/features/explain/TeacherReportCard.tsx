"use client";

import { useState } from "react";
import { Card, CardHeader, Icon, PillAction, PillButton, cx, styles } from "@/components/ds";
import { ListenButton } from "@/features/lesson-flow/LessonChunks";
import { LEVEL_UP_COPY } from "./level-up";
import { QUICK_WIN_UI } from "./quick-win-copy";
import { TEACHER_REPORT_COPY } from "./teacher-report-copy";
import type { ReportItem, TeacherReport } from "./teacher-report";

/**
 * The teacher report card (task C, compact card of 20 Dec): readable in about 5 seconds.
 *
 *   Asosiy to‘siq: <1 line>
 *   "<quote from the answer>"
 *   ➜ <1 action>
 *   [ Yaxshiroq javob ▾ ]  [ Qayta topshirish ]
 *   [ <lesson> ]                       → the part's course page, lesson highlighted
 *   Tezkor yutuqlar                    → the other problems, each collapsed
 *
 * `retry`: a link, or a function (the part page's retry with the goal). None on a mock row's report.
 */
export function TeacherReportCard({ report, retry = null, partLabel = null }: { report: TeacherReport; retry?: string | (() => void) | null; /** "Part 2": shown on the mock page, where the card names its part. */ partLabel?: string | null }) {
  const [showBetter, setShowBetter] = useState(false);
  const { main, others } = report;
  // Nothing went wrong, only the level holds the score: that is a next step, not an obstacle.
  const heading = report.levelUp && report.score.next !== null ? LEVEL_UP_COPY.title(report.score.next) : TEACHER_REPORT_COPY.mainTitle;
  const title = partLabel ? `${partLabel} · ${heading}` : heading;
  // A quick win's approved line often holds its English words already.
  const say = report.levelUp || !/['‘“]\p{L}/u.test(main.action ?? "") ? main.say : [];
  return (
    <Card aria-labelledby={`teacher-report-${report.part}`} data-testid="teacher-report" data-main={main.key} data-ai-text={main.aiText ? "1" : "0"}>
      <CardHeader id={`teacher-report-${report.part}`} title={title} />
      {report.taskDone && (
        <p className="mb-2 text-label text-fg-muted" data-testid="report-task-done">
          {QUICK_WIN_UI.none}
        </p>
      )}
      <p className="text-lead font-semibold text-fg" data-testid="report-problem">
        {main.problem}
      </p>
      {main.quote && (
        <blockquote lang="en" className="mt-2 border-l-2 border-accent pl-3 text-body text-fg" data-testid="report-quote">
          “{main.quote}”
        </blockquote>
      )}
      {main.action && (
        <p className="mt-3 flex gap-2 text-body text-fg" data-testid="report-action">
          <span aria-hidden="true" className="font-semibold">
            ➜
          </span>
          <span>{main.action}</span>
        </p>
      )}
      {say.length > 0 && (
        <div className="mt-4" data-testid="report-say">
          <p className="text-caption font-semibold text-fg-muted">{LEVEL_UP_COPY.sayTitle}</p>
          <ul className="mt-2 grid gap-2">
            {say.map((s) => (
              <li key={s.pattern} className="rounded-tile bg-well px-3 py-2">
                <p lang="en" className="text-body font-semibold text-fg">
                  {s.pattern}
                </p>
                <p lang="en" className="mt-1 text-body text-fg">
                  {s.example}
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-caption text-fg-muted">{s.where}</p>
                  <ListenButton text={s.example} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {main.better && (
          <PillAction variant="quiet" testId="report-better-toggle" onClick={() => setShowBetter((v) => !v)} className="w-full sm:w-auto">
            {main.betterKind === "model" ? TEACHER_REPORT_COPY.modelAnswer : TEACHER_REPORT_COPY.better} <Icon name="chevronDown" size={16} className={cx("transition-transform", showBetter && "rotate-180")} />
          </PillAction>
        )}
        {retry && typeof retry === "string" && (
          <PillButton href={retry} icon="retry" size="lg" className="w-full sm:w-auto">
            {TEACHER_REPORT_COPY.retry}
          </PillButton>
        )}
        {retry && typeof retry === "function" && (
          <PillAction icon="retry" size="lg" onClick={retry} testId="report-retry" className="w-full sm:w-auto">
            {TEACHER_REPORT_COPY.retry}
          </PillAction>
        )}
      </div>
      {main.better && showBetter && (
        <div className="mt-3 flex items-start justify-between gap-2 rounded-tile bg-good px-3 py-2" data-testid="report-better">
          <p lang="en" className="text-body text-fg" data-better-kind={main.betterKind ?? undefined}>
            <BoldMarked text={main.better} />
          </p>
          <ListenButton text={main.better.replaceAll("**", "")} />
        </div>
      )}
      {report.lessonFits && <LessonLink item={main} className="mt-3" />}
      {others.length > 0 && (
        <section className="mt-5 border-t border-line pt-4" data-testid="report-others">
          <p className="text-caption font-semibold text-fg-muted">{QUICK_WIN_UI.quickWinsTitle}</p>
          <ul className="mt-2 grid gap-2">
            {others.map((item) => (
              <OtherItem key={item.key} item={item} />
            ))}
          </ul>
        </section>
      )}
    </Card>
  );
}

export function LessonLink({ item, className }: { item: ReportItem; className?: string }) {
  return (
    <PillButton href={item.lessonHref} variant="quiet" icon="book" className={cx("w-full sm:w-auto", className)} label={item.lesson.title}>
      {item.lesson.title}
    </PillButton>
  );
}

/** One more problem: its line only, until tapped; then its quote, action and lesson. */
export function OtherItem({ item }: { item: ReportItem }) {
  const [open, setOpen] = useState(false);
  return (
    <li data-report-item={item.key} className="rounded-tile bg-well">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cx("flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-body font-medium text-fg", styles.FOCUS_RING)}
      >
        <span>{item.problem}</span>
        <Icon name="chevronDown" size={18} className={cx("shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="grid gap-2 px-3 pb-3">
          {item.quote && (
            <blockquote lang="en" className="border-l-2 border-line pl-3 text-body text-fg">
              “{item.quote}”
            </blockquote>
          )}
          {item.action && <p className="text-body text-fg">➜ {item.action}</p>}
          <LessonLink item={item} />
        </div>
      )}
    </li>
  );
}

/** "I **think** people…": the parts the AI changed in bold, the student's own words plain. */
export function BoldMarked({ text }: { text: string }) {
  const parts = text.split("**");
  if (parts.length % 2 === 0) return <>{text.replaceAll("**", "")}</>;
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="font-semibold">
            {part}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}
