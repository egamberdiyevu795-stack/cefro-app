"use client";

import { useRef, useState } from "react";
import { Card, Icon, PillAction, PillButton, cx } from "@/components/ds";
import { SpeakIconButton } from "@/features/lesson-flow/LessonHelp";
import { LEVEL_UP_COPY, type SayLine } from "./level-up";
import { PHRASE_MARK, PhraseText } from "./PhraseText";
import { betterBits } from "./phrases";
import { TEACHER_REPORT_COPY } from "./teacher-report-copy";
import { LessonLink, OtherItem } from "./TeacherReportCard";
import { QUICK_WIN_UI } from "./quick-win-copy";
import type { TeacherReport } from "./teacher-report";

/*
 * The part result's advice (Umid's screens 1 and 2, 26-27 Dec), top to bottom:
 *   Diagnosis    inside the score card: what is missing for the next score
 *   PhraseDeck   one sentence to memorise per card, swiped
 *   BetterCard   the student's own answer one step up, then the page's one black button
 *   MoreCard     the lesson that teaches it, and the smaller problems, collapsed
 * It reads the same report the mock page and Cefro's coaching read (teacher-report.ts), so they can never disagree.
 */

type Retry = string | (() => void);

export function Diagnosis({ report, className }: { report: TeacherReport; className?: string }) {
  const { main, missing, praise } = report;
  return (
    <div className={className} data-testid="teacher-report" data-main={main.key} data-ai-text={main.aiText ? "1" : "0"}>
      {!missing && <p className="text-label font-medium text-fg-muted">{TEACHER_REPORT_COPY.mainTitle}</p>}
      <h2 className={cx("text-title font-semibold tracking-[-0.01em] text-fg", !missing && "mt-0.5")} data-testid="report-problem">
        {missing ? missing.title : main.problem}
      </h2>
      {missing && <p className="mt-1 text-body text-fg">{missing.text}</p>}
      {!missing && main.quote && (
        <p className="mt-2 text-body text-fg-muted" data-testid="report-quote">
          Siz shunday dedingiz: <span lang="en" className="text-fg">“{main.quote}”</span>
        </p>
      )}
      {!missing && main.action && (
        <p className="mt-2 text-body text-fg" data-testid="report-action">
          {main.action}
        </p>
      )}
      {praise.length > 0 && (
        <p className="mt-3 flex items-start gap-2 text-label font-medium text-fg" data-testid="report-praise">
          <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-white">
            <Icon name="check" size={12} />
          </span>
          {praise.join(" ")}
        </p>
      )}
    </div>
  );
}

/** The sentences to memorise: one per card, the next one peeking in from the right. */
export function PhraseDeck({ say }: { say: readonly SayLine[] }) {
  const [at, setAt] = useState(0);
  const track = useRef<HTMLUListElement>(null);
  if (say.length === 0) return null;
  const many = say.length > 1;
  const show = (i: number) => {
    const el = track.current?.children[i] as HTMLElement | undefined;
    if (el && track.current) track.current.scrollTo({ left: el.offsetLeft - track.current.offsetLeft, behavior: "smooth" });
  };
  return (
    <section aria-label="Yodlanadigan gaplar" data-testid="report-say">
      <ul
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          const step = (el.scrollWidth - el.clientWidth) / Math.max(1, say.length - 1);
          setAt(step > 0 ? Math.round(el.scrollLeft / step) : 0);
        }}
        className={cx("flex items-stretch gap-2.5", many && "-mx-4 snap-x snap-mandatory scroll-px-4 overflow-x-auto overscroll-x-contain px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:scroll-px-0 lg:px-0")}
      >
        {say.map((line) => (
          <li key={line.pattern} className={cx("snap-start", many ? "w-[88%] shrink-0 lg:w-[calc(50%-0.3125rem)]" : "w-full")}>
            <Card className="h-full">
              <div className="flex items-center justify-between gap-3">
                <span className="rounded-full bg-accent-soft px-2.5 py-1 text-caption font-semibold text-accent-strong first-letter:uppercase">{line.where}</span>
                <SpeakIconButton text={line.example} rate={0.9} label={`Tinglash: ${line.example}`} testId="phrase-listen" />
              </div>
              <PhraseText line={line} className="mt-3 text-[1.25rem] leading-[2.125rem]" />
              {line.uz && <p className="mt-3 text-body text-fg-muted">{line.uz}</p>}
              <div className="mt-4 border-t border-line pt-3">
                <p className="text-label font-semibold text-fg-muted">{LEVEL_UP_COPY.usage}</p>
                <p lang="en" className="mt-1 text-body text-fg">
                  {line.example}
                </p>
                {line.exampleUz && <p className="mt-1 text-label text-fg-muted">{line.exampleUz}</p>}
              </div>
            </Card>
          </li>
        ))}
      </ul>
      {many && (
        <div className="mt-1 flex justify-center lg:hidden">
          {say.map((line, i) => (
            <button key={line.pattern} type="button" aria-label={`${i + 1}-gap`} aria-current={i === at ? "true" : undefined} onClick={() => show(i)} className="flex h-8 items-center px-1 focus-visible:outline-2 focus-visible:outline-accent">
              <span className={cx("h-1.5 rounded-full transition-[width,background-color] duration-200", i === at ? "w-6 bg-fg" : "w-1.5 bg-fg-subtle")} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function RetryButton({ retry }: { retry: Retry }) {
  return typeof retry === "string" ? (
    <PillButton href={retry} icon="retry" size="lg" className="w-full">
      {TEACHER_REPORT_COPY.retry}
    </PillButton>
  ) : (
    <PillAction icon="retry" size="lg" onClick={retry} testId="report-retry" className="w-full">
      {TEACHER_REPORT_COPY.retry}
    </PillAction>
  );
}

/** "5 ballga yaqinroq javobingiz": their own words one step up, only what to take from it marked, then the retry. */
export function BetterCard({ report, retry, retryNote = null }: { report: TeacherReport; retry: Retry | null; retryNote?: string | null }) {
  const { main, score } = report;
  const action = retry && (
    <>
      <RetryButton retry={retry} />
      {retryNote && (
        <p className="mt-2.5 text-center text-label text-fg-muted" data-testid="retry-note">
          {retryNote}
        </p>
      )}
    </>
  );
  if (!main.better) return action ? <div>{action}</div> : null;
  const { bits, known } = betterBits(main.better, main.say);
  const own = main.betterKind === "own" && score.next !== null;
  return (
    <Card aria-labelledby={`better-${report.part}`} data-testid="report-better">
      <div className="flex items-center justify-between gap-3">
        <h2 id={`better-${report.part}`} className="text-title font-semibold tracking-[-0.01em] text-fg">
          {own ? LEVEL_UP_COPY.closer(score.next!) : TEACHER_REPORT_COPY.modelAnswer}
        </h2>
        <SpeakIconButton text={main.better.replaceAll("**", "")} rate={0.9} label="Javobni tinglash" testId="better-listen" />
      </div>
      <p lang="en" className="mt-2 text-lead leading-[1.875rem] text-fg" data-better-kind={main.betterKind ?? undefined}>
        {bits.map((b, i) =>
          b.mark ? (
            <mark key={i} className={PHRASE_MARK}>
              {b.text}
            </mark>
          ) : (
            <span key={i}>{b.text}</span>
          ),
        )}
      </p>
      {bits.some((b) => b.mark) && <p className="mt-4 border-t border-line pt-3 text-body text-fg">{LEVEL_UP_COPY.dontLearnAll(known)}</p>}
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

/** The lesson that teaches it and the smaller problems, collapsed. Nothing to show: no card. */
export function MoreCard({ report, practice = null }: { report: TeacherReport; /** The short practice of this fix ("Mashq qilish"). */ practice?: React.ReactNode }) {
  if (!report.lessonFits && report.others.length === 0 && !practice) return null;
  return (
    <Card>
      {practice}
      {report.lessonFits && <LessonLink item={report.main} className={cx("!w-full", practice ? "mt-2" : null)} />}
      {report.others.length > 0 && (
        <section className={cx(Boolean(report.lessonFits || practice) && "mt-4 border-t border-line pt-4")} data-testid="report-others">
          <p className="text-caption font-semibold text-fg-muted">{QUICK_WIN_UI.quickWinsTitle}</p>
          <ul className="mt-2 grid gap-2">
            {report.others.map((item) => (
              <OtherItem key={item.key} item={item} />
            ))}
          </ul>
        </section>
      )}
    </Card>
  );
}
