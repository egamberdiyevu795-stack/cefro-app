import Link from "next/link";
import { PartScoreLine } from "./PartScoreLine";
import { Card, CardHeader, DeltaLabel, DemoLabel, Icon, PillAction, PillButton, RollingNumber, ScoringLabel, cx, styles, type IconName } from "@/components/ds";
import { describeFailure } from "@/features/speaking-practice/lib/failure-messages";
import { TeacherPlayer } from "./TeacherPlayer";
import type { TeacherListen } from "@/features/teacher/mock-view";
import { RecordingPlayer } from "@/features/speaking-practice/components/RecordingPlayer";
import { audioRetentionNote } from "@/domain/audio-retention";
import { mockLink } from "@/features/demo/demo-mode";
import { practiceHref as practiceLink } from "@/features/speaking-practice/lib/practice-flow";
import { ExplanationCard } from "@/features/explain/ExplanationCard";
import { Diagnosis } from "@/features/explain/NextStep";
import { teacherReportOf } from "@/features/explain/teacher-report";
import { LessonPhrasesCard, RetestCard } from "./lesson-cards";
import { usedLessonPhrases } from "./lesson-phrases";
import { FeedbackHelpful, type FeedbackHelpfulTarget } from "./FeedbackHelpful";
import { TranscriptWithFixes } from "./TranscriptWithFixes";
import type { TranscriptFixesView } from "./transcript-fixes";
import { GOAL_LABEL, GOAL_NOTE, formatDuration, type QuestionVerdict, type ResultPageState, type ResultView } from "./view-model";

/*
 * Result page sections. Built only from components/ds and the design-system tokens; values come from the view model.
 * One black (primary) action per screen: "Shu maqsad bilan qayta urinish" on a result, "Qayta yozib olish" when it couldn't be scored,
 * none while scoring.
 */

type Task = { id: string; title: string; part: number; prompts: readonly string[] };

const practiceHref = (task: { id: string }) => practiceLink(task.id);

/**
 * Where an action goes: a link (the prototype, a page of its own) or a callback (the practice page, which keeps its
 * state and shows the next step in place).
 */
export type ActionTarget = string | (() => void);

export function Action({
  target,
  variant = "primary",
  size = "md",
  icon,
  disabled,
  className,
  children,
}: {
  target: ActionTarget;
  variant?: "primary" | "quiet" | "light";
  size?: "lg" | "md" | "sm";
  icon?: IconName;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return typeof target === "string" ? (
    <PillButton href={target} variant={variant} size={size} icon={icon} className={className}>
      {children}
    </PillButton>
  ) : (
    <PillAction onClick={target} variant={variant} size={size} icon={icon} disabled={disabled} className={className}>
      {children}
    </PillAction>
  );
}

/** A stored recording the student can play back (real attempts only). */
export type AnswerAudio = {
  src: string;
  durationMs: number | null;
  /** Audio retention: when the daily job deleted the audio (then no player), or when it will. */
  deletedAt?: string | null;
  deletesAt?: string | null;
};

/* --------------------------------------------------------------------------------------------------- scored result */

/**
 * Phone, top to bottom: result, questions, biggest fix, patterns (when there are any), skills, your answer.
 * Desktop: [result, biggest fix, patterns, your answer] | [questions, skills]. The columns are `display: contents` on phones so
 * the cards take their own `order`.
 */
export function ScoredResult({
  view,
  task,
  retryHref,
  onCompare,
  audio,
  lesson = null,
  demo = false,
  explain = false,
  quickWins = false,
  teacher = null,
  yourTeacher = null,
  helpful = null,
  retest = null,
  retryNote = null,
  lesson7Card = null,
  children,
}: {
  /** Part 1.1 / 1.2 lesson 7: the comparison card (result/lesson-cards.tsx), under the result card. */
  lesson7Card?: React.ReactNode;
  /** Next to "Shu maqsad bilan qayta urinish" on a mock answer: the retries left ("2 ta qayta urinish qoldi"). */
  retryNote?: string | null;
  view: ResultView;
  /**
   * Coming from lesson 8 (the retest): compare with the first (entry) test, show the lesson lines the student used, and
   * a link that marks Part 2 finished. `onCompareEntry` is null when there is no entry test to compare with.
   */
  retest?: { onCompareEntry: ActionTarget | null; homeHref: string } | null;
  /** "Bu fikr foydali bo’ldimi?" under the Biggest fix: the student's own attempt, or a demo. Never on the teacher's view. */
  helpful?: FeedbackHelpfulTarget | null;
  /**
   * A teacher's read-only view of a student's shared attempt (Teacher view T5): the student's name instead of "Your",
   * no player, no Retry, no Learn how, no comparison. `children` goes under the result card ("Sizning fikringiz").
   */
  teacher?: { studentName: string; /** The recording the teacher may play, or the "deleted" note. */ listen?: TeacherListen | null } | null;
  /** The student's own page: the level their teacher gave ("B2"), next to CEFRO's band, never instead of it. */
  yourTeacher?: string | null;
  children?: React.ReactNode;
  task: Task;
  /** The approved lesson for the biggest fix ("Qanday qilishni o’rganing"); null when no approved lesson matches (then no link). */
  lesson?: FixLesson | null;
  /** Mock data (the /result prototype): the "Demo result" label at the top of the result card. Never for a real attempt. */
  demo?: boolean;
  /** EXPLAIN_V2: "Nega X, Y emas?" instead of the generic biggest fix (server/explain/flag.ts). Default off: today's screen. */
  explain?: boolean;
  /** QUICK_WINS (server/explain/flag.ts): quick wins and the lesson rule's lessons inside the explanation (docs/quick-wins.md). */
  quickWins?: boolean;
  /** "Shu maqsad bilan qayta urinish": a link (default: the practice page) or a callback. */
  retryHref?: ActionTarget;
  /** A retry: open the side-by-side comparison with the previous attempt. */
  onCompare?: ActionTarget | null;
  audio?: AnswerAudio | null;
}) {
  // The advice (27 Dec): its first lines sit in the score card, the rest right under it.
  const report = explain && quickWins && view.explanation?.title && !teacher ? teacherReportOf(view.explanation, { demo, aiText: true }) : null;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,0.62fr)] lg:items-start">
      <div className="contents lg:flex lg:flex-col lg:gap-4">
        <ResultCard view={view} onCompare={teacher ? null : (onCompare ?? null)} demo={demo} teacher={teacher} yourTeacher={yourTeacher} diagnosis={report && <Diagnosis report={report} className="mt-5" />} className="order-1 lg:order-none" />
        {children && <div className={cx(report ? "order-3" : "order-1", "lg:order-none")}>{children}</div>}
        {lesson7Card && !teacher && <div className="order-2 lg:order-none">{lesson7Card}</div>}
        {retest && !teacher && <RetestCard onCompareEntry={retest.onCompareEntry} homeHref={retest.homeHref} className="order-2 lg:order-none" />}
        {explain && view.explanation?.title && !teacher ? (
          <div className="order-2 lg:order-none" data-testid="explanation-slot">
            <ExplanationCard explanation={view.explanation} demo={demo} quickWins={quickWins} diagnosisAbove={report !== null} retryNote={retryNote} retry={quickWins ? (retryHref ?? practiceHref(task)) : null} attemptId={helpful && "attemptId" in helpful ? helpful.attemptId : null} />
            {!report && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Action target={retryHref ?? practiceHref(task)} icon="retry" className="w-full sm:w-auto">
                  Shu maqsad bilan qayta urinish
                </Action>
                {retryNote && <span className="text-label text-fg-muted" data-testid="retry-note">{retryNote}</span>}
              </div>
            )}
          </div>
        ) : (
          <BiggestFixCard view={view} retryHref={teacher ? null : (retryHref ?? practiceHref(task))} lesson={teacher ? null : lesson} retryNote={teacher ? null : retryNote} className="order-3 lg:order-none" />
        )}
        {retest && !teacher && <LessonPhrasesCard phrases={usedLessonPhrases(view.transcript)} className="order-3 lg:order-none" />}
        {view.mistakes ? (
          view.mistakes.length > 0 && <MistakesCard mistakes={view.mistakes} className="order-3 lg:order-none" />
        ) : (
          view.patterns.length > 0 && <PatternsCard patterns={view.patterns} className="order-3 lg:order-none" />
        )}
        {helpful && !teacher && <FeedbackHelpful target={helpful} className="order-4 lg:order-none" />}
        <AnswerCard
          title={teacher ? "Javob" : undefined}
          transcript={view.transcript}
          fixes={view.transcriptFixes}
          durationMs={view.durationMs}
          audio={teacher ? null : audio}
          listen={teacher?.listen ?? null}
          who={teacher?.studentName}
          className="order-6 lg:order-none"
        />
      </div>
      <div className="contents lg:flex lg:flex-col lg:gap-4">
        <QuestionsCard view={view} className={cx(view.questions.every((q) => q.verdict === "answered") ? "order-4" : "order-2", "lg:order-none")} />
        <SkillsCard view={view} className="order-5 lg:order-none" />
      </div>
    </div>
  );
}

const ZERO_TEXT: Partial<Record<NonNullable<ResultView["zeroReason"]>, string>> = {
  below_B1: "Ball 0, chunki barcha savollarga javob berilgan bo’lsa ham, til darajasi B1 dan past.",
  below_A2: "Ball 0, chunki barcha savollarga javob berilgan bo’lsa ham, til darajasi A2 dan past.",
  below_A1: "Ball 0, chunki hali baholanadigan mazmunli nutq yo’q.",
  memorized_or_irrelevant: "Ball 0, chunki javob bu savollarga javob bermaydi: u tayyorlab kelingandek yoki boshqa narsa haqida.",
  no_question_on_topic: "Ball 0, chunki hech bir savolga javob berilmadi.",
};

function ResultCard({
  view,
  onCompare,
  demo,
  teacher = null,
  yourTeacher = null,
  diagnosis = null,
  className,
}: {
  /** What is missing for the next score (features/explain/NextStep.tsx). */
  diagnosis?: React.ReactNode;
  view: ResultView;
  onCompare: ActionTarget | null;
  demo: boolean;
  teacher?: { studentName: string } | null;
  yourTeacher?: string | null;
  className?: string;
}) {
  const retry = view.retry;
  const change = retry ? retry.band - retry.previousBand : 0;
  return (
    <Card aria-labelledby="result-title" className={className}>
      {demo && <DemoLabel className="mb-3" />}
      <p className="text-caption text-fg-muted">
        {teacher ? `${teacher.studentName} · ` : ""}{view.partLabel} · {view.taskTitle}
      </p>
      {retry && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-label font-semibold text-fg">
            Ball {retry.previousBand} → {retry.band}
          </span>
          {change > 0 && <DeltaLabel label={`Oxirgi urinishingizdan ${change} ball yuqori`}>+{change} ball</DeltaLabel>}
          {retry.goal && (
            <span className="inline-flex items-center gap-1 text-label text-fg">
              <span aria-hidden="true" className="text-fg-muted">·</span>
              <Icon name={retry.goal === "met" ? "check" : retry.goal === "partly" ? "partly" : "cross"} size={14} className="text-fg-subtle" />
              {GOAL_LABEL[retry.goal]}
              {GOAL_NOTE[retry.goal] && <span className="text-fg-muted">· {GOAL_NOTE[retry.goal]}</span>}
            </span>
          )}
        </div>
      )}
      <h1 id="result-title" className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1" aria-label={view.headline}>
        <span className="text-stat font-semibold tracking-[-0.03em] text-fg">
          <RollingNumber value={String(view.band)} />
        </span>
        <span className="text-lead text-fg-muted">/ {view.bandMax} ball</span>
      </h1>
      {yourTeacher && (
        <p className="mt-1 text-body text-fg" data-testid="your-teacher">
          <span className="text-fg-muted">CEFRO: {view.bandLabel} · </span>
          Ustozingiz: <span className="font-semibold">{yourTeacher}</span>
        </p>
      )}

      <BandMeter band={view.band} bandMax={view.bandMax} className="mt-4" />
      {!teacher && <PartScoreLine partLabel={view.partLabel} band={view.band} className="mt-3" />}
      {diagnosis}
      {view.zeroReason && ZERO_TEXT[view.zeroReason] && <p className="mt-1 text-label text-fg-muted">{ZERO_TEXT[view.zeroReason]}</p>}
      {view.provisional && <p className="mt-1 text-label text-fg-muted">Bu urinishda talaffuz tekshirilmadi.</p>}
      {retry?.goalText && (
        <p className="mt-4 border-t border-line pt-3 text-label text-fg-muted">
          {teacher ? "Maqsad" : "Maqsadingiz"}: <span className="text-fg">{retry.goalText}</span>
        </p>
      )}
      {retry && onCompare && (
        <Action target={onCompare} variant="quiet" size="sm" icon="layers" className="mt-3">
          Oxirgi urinishingiz bilan solishtirish
        </Action>
      )}
      {view.developmentEvaluator && (
        <p data-testid="development-evaluator" className="mt-4 rounded-tile bg-well p-3 text-label text-fg">
          <span className="font-semibold">Development evaluator.</span> Bu natija lokal test baholovchisidan, haqiqiy
          baholash emas.
        </p>
      )}
    </Card>
  );
}

/** One segment per point, filled up to the score (27 Dec: it had one for 0 too, so 4 of 5 looked full, and a fixed "Maqsad" nobody chose). */
export function BandMeter({ band, bandMax, className }: { band: number; bandMax: number; className?: string }) {
  return (
    <div className={cx("grid gap-1.5", className)} style={{ gridTemplateColumns: `repeat(${bandMax}, minmax(0, 1fr))` }} role="img" aria-label={`${bandMax} balldan ${band} ball`}>
      {Array.from({ length: bandMax }, (_, i) => (
        <div key={i} className="h-2 overflow-hidden rounded-full bg-well">
          {i < band && <div className="bar-fill h-full rounded-full bg-accent" style={{ animationDelay: `${i * 60}ms` }} />}
        </div>
      ))}
    </div>
  );
}

const VERDICT_ICON: Record<QuestionVerdict, IconName> = { answered: "check", partly: "partly", not_counted: "cross" };

function QuestionsCard({ view, className }: { view: ResultView; className?: string }) {
  const counted = view.questions.filter((q) => q.verdict !== "not_counted").length;
  // Every question answered: one line says it (27 Dec); the list is only for what went wrong.
  if (view.questions.length > 0 && view.questions.every((q) => q.verdict === "answered")) {
    return (
      <Card aria-labelledby="questions-title" className={className}>
        <h2 id="questions-title" className="flex items-center gap-3 text-body font-semibold text-fg">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-white">
            <Icon name="check" size={14} />
          </span>
          {view.questions.length} ta savolning hammasiga javob berdingiz
        </h2>
      </Card>
    );
  }
  return (
    <Card aria-labelledby="questions-title" className={className}>
      <CardHeader id="questions-title" title="Savollar" action={<span className="text-label text-fg-muted">{view.questions.length} tadan {counted} tasi hisoblandi</span>} />
      <ol className="-my-1 divide-y divide-line">
        {view.questions.map((q) => (
          <li key={q.id} className="flex gap-3 py-3">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-well text-fg">
              <Icon name={VERDICT_ICON[q.verdict]} size={14} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-body font-semibold text-fg">{q.number}-savol</span>
                <span className="shrink-0 text-label font-medium text-fg">{q.verdictLabel}</span>
              </p>
              <p className="text-label text-fg-muted">{q.prompt}</p>
              {q.verdict !== "answered" && q.reason && <p className="mt-1 text-body text-fg">{q.reason}</p>}
              {q.hint && !q.reason.includes(q.hint.replace(/^Next time, |\.$/g, "")) && (
                <p className="mt-1 text-body font-medium text-fg" data-testid="question-hint">
                  {q.hint}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** A lesson link on the Biggest fix card: the lesson page for this result, and the lesson's title. */
export type FixLesson = { href: string; title: string };

/**
 * "Shu maqsad bilan qayta urinish" opens the practice page as a retry of this attempt (`retryHref`), which carries the goal.
 * "Qanday qilishni o’rganing" (quiet) opens the approved lesson for this fix, when there is one.
 */
function BiggestFixCard({
  view,
  retryHref,
  lesson,
  retryNote = null,
  className,
}: {
  view: ResultView;
  retryHref: ActionTarget | null;
  lesson: FixLesson | null;
  retryNote?: string | null;
  className?: string;
}) {
  const { fix } = view;
  return (
    <Card aria-labelledby="fix-title" className={className}>
      <CardHeader id="fix-title" title="Asosiy tuzatish" />
      <p className="text-caption text-fg-muted">{fix.label}</p>
      <p className="mt-3 text-caption text-fg-muted">{fix.quoteLabel}</p>
      {fix.quoteKind === "student" ? (
        <blockquote className="mt-1 border-l-2 border-accent pl-3 text-body text-fg">“{fix.quote}”</blockquote>
      ) : (
        <p className="mt-1 text-body text-fg">{fix.quote}</p>
      )}
      <p className="mt-4 text-caption text-fg-muted">{fix.adviceLabel}</p>
      <p className="mt-1 text-lead font-medium text-fg">{fix.tryInstead}</p>
      {(fix.goal || fix.check) && (
        <div className="mt-5 rounded-tile bg-well p-3">
          {fix.goal && (
            <>
              <p className="text-caption font-semibold text-fg">{retryHref ? "Qayta urinish uchun maqsad" : "Qayta urinish uchun maqsad"}</p>
              <p className="mt-1 text-body text-fg">{fix.goal}</p>
            </>
          )}
          {fix.check && <p className={cx("text-label text-fg-muted", fix.goal && "mt-2")}>Natija berganini shundan bilasiz: {fix.check}</p>}
        </div>
      )}
      {retryHref && (
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Action target={retryHref} icon="retry" className="w-full sm:w-auto">
            Shu maqsad bilan qayta urinish
          </Action>
          {retryNote && <RetryNote text={retryNote} />}
          {lesson && (
            <PillButton href={lesson.href} variant="quiet" icon="book" className="w-full sm:w-auto" label={`Qanday qilishni o’rganing: ${lesson.title}`}>
              Qanday qilishni o’rganing
            </PillButton>
          )}
        </div>
      )}
    </Card>
  );
}

/** "Eng ko’zga tashlangan xatolar" (27 Dec): the kind, the right words with what changed in green, what was said, and why. */
function MistakesCard({ mistakes, className }: { mistakes: NonNullable<ResultView["mistakes"]>; className?: string }) {
  return (
    <Card aria-labelledby="mistakes-title" className={cx("!pb-2", className)} data-testid="mistakes">
      <h2 id="mistakes-title" className="pb-3 text-title font-semibold tracking-[-0.01em] text-fg">
        Eng ko’zga tashlangan xatolar
      </h2>
      <ul className="divide-y divide-line border-t border-line">
        {mistakes.map((m) => (
          <li key={m.youSaid} className="py-3.5">
            {m.title && <p className="text-label font-semibold text-mark">{m.title}</p>}
            <p lang="en" className="mt-1 text-title font-semibold text-fg">
              {m.better.map((part, i) => (part.changed && part.text.trim() ? <mark key={i} className="rounded bg-good px-0.5 text-fg">{part.text}</mark> : <span key={i}>{part.text}</span>))}
            </p>
            <p className="mt-1 text-label text-fg-muted">
              Siz aytdingiz: <span lang="en">{m.youSaid}</span>
            </p>
            <p className="mt-1 text-label text-fg">{m.why}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Repeated mistakes, under the biggest fix: name, how many times, one quote. Hidden when there are none. */
function PatternsCard({ patterns, className }: { patterns: ResultView["patterns"]; className?: string }) {
  return (
    <Card aria-labelledby="patterns-title" className={className} data-testid="patterns">
      <CardHeader id="patterns-title" title="Bu javobdagi takrorlanuvchi xatolar" />
      <ul className="-my-1 divide-y divide-line">
        {patterns.map((p) => (
          <li key={p.name} className="py-3">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-body font-semibold text-fg">{p.name}</span>
              <span className="shrink-0 text-label text-fg-muted">{p.count === 1 ? "bir marta" : `${p.count} marta`}</span>
            </p>
            <blockquote className="mt-1.5 border-l-2 border-accent pl-3 text-body text-fg">&ldquo;{p.quote}&rdquo;</blockquote>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Each skill folded by default: name and level; open for the quote and why. */
function SkillsCard({ view, className }: { view: ResultView; className?: string }) {
  return (
    <Card aria-labelledby="skills-title" className={className}>
      <CardHeader id="skills-title" title="Ko’nikmalar" />
      <ul className="-my-1 divide-y divide-line">
        {view.skills.map((s) => (
          <li key={s.feature}>
            <details className="group">
              <summary
                className={cx(
                  "flex min-h-11 cursor-pointer list-none items-center gap-3 py-2 [&::-webkit-details-marker]:hidden",
                  styles.FOCUS_RING,
                )}
              >
                <span className="flex-1 text-body font-semibold text-fg">{s.name}</span>
                <span className={cx("text-body", s.level ? "font-medium text-fg" : "text-fg-muted")}>
                  {s.previousLevelLabel && (
                    <>
                      <span className="sr-only">avval </span>
                      <span className="text-fg-muted">{s.previousLevelLabel}</span>
                      <span aria-hidden="true"> → </span>
                      <span className="sr-only">, now </span>
                    </>
                  )}
                  {s.levelLabel}
                </span>
                <Icon name="chevronDown" size={16} className="text-fg-subtle transition-transform group-open:rotate-180" />
              </summary>
              <div className="pb-4 pr-7">
                {s.level === null ? (
                  <p className="text-body text-fg-muted">{view.pronunciationNote ?? "Bu urinishda talaffuz tekshirilmadi."}</p>
                ) : (
                  <>
                    {s.quote && (
                      <>
                        {s.quoteLabel && <p className="mb-1 text-caption font-semibold text-fg">{s.quoteLabel}</p>}
                        <blockquote className="border-l-2 border-accent pl-3 text-body text-fg">“{s.quote}”</blockquote>
                      </>
                    )}
                    {s.note && <p className={cx("text-body text-fg-muted", s.quote && "mt-2")}>{s.note}</p>}
                  </>
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function AnswerCard({
  title = "Javobingiz",
  transcript,
  durationMs,
  empty,
  audio,
  listen,
  who = "student",
  fixes,
  className,
}: {
  title?: string;
  /** A teacher's player (or the "deleted" note) for the student's recording. */
  listen?: TeacherListen | null;
  who?: string;
  transcript: string | null;
  durationMs: number;
  /** The transcript with the student's mistakes underlined and expandable; null/absent = the plain transcript. */
  fixes?: TranscriptFixesView | null;
  /** Shown instead of the transcript when there is none. */
  empty?: string;
  /** The stored recording: a real player. Without it, no player (never a control that does nothing). */
  audio?: AnswerAudio | null;
  className?: string;
}) {
  const retentionNote = audio ? audioRetentionNote({ deletedAt: audio.deletedAt ?? null, deletesAt: audio.deletesAt ?? null }) : null;
  return (
    <Card aria-labelledby="answer-title" className={className}>
      <CardHeader
        id="answer-title"
        title={title}
        action={
          <span className="inline-flex items-center gap-1.5 text-label text-fg-muted">
            <Icon name="clock" size={14} className="text-fg-subtle" />
            {formatDuration(durationMs)}
          </span>
        }
      />
      {listen && <TeacherPlayer listen={listen} who={who} className="mb-4" />}
      {audio ? (
        <div className="mb-4">
          {!audio.deletedAt && <RecordingPlayer src={audio.src} durationMs={audio.durationMs} label="Yozib olingan javobingiz" />}
          {retentionNote && (
            <p data-testid="audio-retention" className={cx("text-label text-fg-muted", !audio.deletedAt && "mt-2")}>
              {retentionNote}
            </p>
          )}
        </div>
      ) : null}
      {transcript && fixes ? (
        <TranscriptWithFixes view={fixes} />
      ) : (
        <>
          <p className="text-caption text-fg-muted">Matn</p>
          {transcript ? <p className="mt-1 text-body text-fg">{transcript}</p> : <p className="mt-1 text-body text-fg-muted">{empty}</p>}
        </>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------------------------------------------------- other states */

const STEPS = [
  { key: "saved", label: "Yozuv saqlandi" },
  { key: "transcribing", label: "Aytganlaringiz yozib olinmoqda" },
  { key: "scoring", label: "Javobingiz baholanmoqda" },
] as const;

/**
 * Waiting for the result. No black button: there is nothing to do yet. A retry shows its goal. `notice` is a quiet
 * line for a slow or interrupted check (practice page).
 */
export function ScoringResult({
  state,
  notice,
  demo = false,
}: {
  state: Extract<ResultPageState, { kind: "scoring" }>;
  notice?: string | null;
  /** Mock data: the "Demo result" label. Never for a real attempt. */
  demo?: boolean;
}) {
  const current = STEPS.findIndex((s) => s.key === state.step);
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4">
      <Card aria-labelledby="result-title">
        {demo && <DemoLabel className="mb-3" />}
        <p className="text-caption text-fg-muted">Natijangiz · {state.task.title}</p>
        <h1 id="result-title" className="mt-2 text-stat font-semibold tracking-[-0.03em] text-fg">
          Baholanmoqda…
        </h1>
        <p className="mt-3 text-body text-fg-muted">
          Biz sinchiklab baholaymiz, shuning uchun bu bir necha daqiqa olishi mumkin. Bu yerda kutishingiz shart emas: natijangiz saqlangan va tayyor bo’lgach, Tarix sahifasida bo’ladi.
        </p>
        <p className="mt-1 flex flex-wrap gap-x-4">
          <Link
            href={mockLink("/dashboard", demo)}
            data-testid="scoring-home"
            className={cx("inline-flex min-h-11 items-center text-label text-fg-muted underline underline-offset-2 hover:text-fg", styles.FOCUS_RING)}
          >
            Bosh sahifaga qaytish
          </Link>
          <Link
            href={mockLink("/history", demo)}
            data-testid="scoring-history"
            className={cx("inline-flex min-h-11 items-center text-label text-fg-muted underline underline-offset-2 hover:text-fg", styles.FOCUS_RING)}
          >
            Tarixni ochish
          </Link>
        </p>
        {notice && (
          <p role="status" className="mt-2 text-body text-fg">
            {notice}
          </p>
        )}
        {state.goal && (
          <p role="note" aria-label="Maqsadingiz" data-testid="goal-card" className="mt-4 rounded-tile bg-well p-3 text-body text-fg">
            <span className="font-semibold">Maqsadingiz:</span> {state.goal}
          </p>
        )}
        <ol className="mt-5 divide-y divide-line border-t border-line">
          {STEPS.map((step, i) => (
            <li key={step.key} className="flex min-h-11 items-center justify-between gap-3 py-2">
              <span className={cx("text-body", i <= current ? "text-fg" : "text-fg-muted")}>{step.label}</span>
              {i < current ? (
                <span className="inline-flex items-center gap-1.5 text-label text-fg">
                  <Icon name="check" size={14} className="text-fg-subtle" />
                  Tayyor
                </span>
              ) : i === current ? (
                <ScoringLabel />
              ) : (
                <span className="text-label text-fg-muted">Keyingisi</span>
              )}
            </li>
          ))}
        </ol>
      </Card>
      <AnswerCard transcript={state.transcript} durationMs={state.durationMs} empty="Matningiz birozdan keyin shu yerda chiqadi." />
    </div>
  );
}

/** Couldn't score: too short to rate, or no speech found. "Qayta yozib olish" is the black button. */
export function NotScoredResult({
  state,
  recordHref,
  audio,
  demo = false,
}: {
  state: Extract<ResultPageState, { kind: "not_scored" }>;
  recordHref?: ActionTarget;
  audio?: AnswerAudio | null;
  /** Mock data: the "Demo result" label. Never for a real attempt. */
  demo?: boolean;
}) {
  const tooShort = state.reason === "too_short";
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4">
      <Card aria-labelledby="result-title">
        {demo && <DemoLabel className="mb-3" />}
        <p className="text-caption text-fg-muted">Natijangiz · {state.task.title}</p>
        <h1 id="result-title" className="mt-2 text-title font-medium tracking-[-0.01em] text-fg">
          Bu javobni baholab bo’lmadi
        </h1>
        <p className="mt-2 text-body text-fg">
          {tooShort
            ? state.task.part === 1
              ? `Baholash uchun juda qisqa edi${state.wordCount !== null ? ` (${state.wordCount} ta so’z)` : ""}. Signal chalinganda har bir savolga sabab yoki tafsilot bilan javob bering.`
              : `Baholash uchun juda qisqa edi${state.wordCount !== null ? ` (${state.wordCount} ta so’z)` : ""}. Part ${state.task.part} uchun taxminan ikki daqiqa kerak: har bir savolga sabab yoki misol bilan javob bering.`
            : "Yozuvda yetarli nutq eshitilmadi. To’g’ri mikrofon tanlanganini tekshirib, qayta yozib oling."}
        </p>
        <p className="mt-5 text-caption font-semibold text-fg">Barcha {state.task.prompts.length} ta savolga javob bering</p>
        <ol className="mt-2 space-y-2">
          {state.task.prompts.map((prompt, i) => (
            <li key={prompt} className="flex gap-3 text-body text-fg">
              <span className="w-4 shrink-0 font-semibold">{(state.task.delivery?.firstQuestionNumber ?? 1) + i}</span>
              {prompt}
            </li>
          ))}
        </ol>
        <div className="mt-6">
          <Action target={recordHref ?? practiceHref(state.task)} icon="mic" className="w-full sm:w-auto">
            Qayta yozib olish
          </Action>
        </div>
      </Card>
      <AnswerCard
        transcript={state.transcript}
        durationMs={state.durationMs}
        audio={audio}
        empty={tooShort ? "Matn yo’q." : "Yozuvda nutq topilmadi."}
      />
    </div>
  );
}

/**
 * Any other failure: the app's existing student-facing copy. When processing can run again on the saved recording,
 * "Qayta urinish" (`onTryAgain`) is the black button unless the copy says to record again; the other action is quiet.
 */
export function FailedResult({
  state,
  recordHref,
  onTryAgain,
  isRetrying = false,
  retryError = null,
  demo = false,
  audio,
}: {
  state: Extract<ResultPageState, { kind: "failed" }>;
  /** Mock data: the "Demo result" label. Never for a real attempt. */
  demo?: boolean;
  /** The stored recording, shown with the transcript when AI scoring is not ready (the answer is never lost). */
  audio?: AnswerAudio | null;
  recordHref?: ActionTarget;
  onTryAgain?: (() => void) | null;
  isRetrying?: boolean;
  retryError?: string | null;
}) {
  if (state.aiPending) {
    return <AiPendingResult state={state} recordHref={recordHref} audio={audio} onTryAgain={onTryAgain} isRetrying={isRetrying} retryError={retryError} demo={demo} />;
  }
  const copy = describeFailure(state.failure);
  const canTryAgain = Boolean(onTryAgain) && copy.canRetryProcessing;
  const tryAgainFirst = canTryAgain && !copy.suggestReRecord;
  return (
    <div className="mx-auto max-w-2xl">
      <Card aria-labelledby="result-title">
        {demo && <DemoLabel className="mb-3" />}
        <p className="text-caption text-fg-muted">Natijangiz · {state.task.title}</p>
        <h1 id="result-title" className="mt-2 text-title font-medium tracking-[-0.01em] text-fg">
          {copy.title}
        </h1>
        <p className="mt-2 text-body text-fg">{copy.message}</p>
        {retryError && (
          <p role="alert" className="mt-3 rounded-tile bg-well p-3 text-body text-fg">
            <span className="font-semibold">Bo’lmadi.</span> {retryError}
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          {canTryAgain && (
            <PillAction
              onClick={onTryAgain!}
              variant={tryAgainFirst ? "primary" : "quiet"}
              icon="retry"
              disabled={isRetrying}
              className="w-full sm:w-auto"
            >
              {isRetrying ? "Qayta urinilmoqda…" : "Qayta urinish"}
            </PillAction>
          )}
          <Action target={recordHref ?? practiceHref(state.task)} variant={tryAgainFirst ? "quiet" : "primary"} icon="mic" className="w-full sm:w-auto">
            Qayta yozib olish
          </Action>
        </div>
        {canTryAgain && <p className="mt-3 text-label text-fg-muted">Yozuvingiz saqlangan, shuning uchun &ldquo;Qayta urinish&rdquo; uchun yangi javob kerak emas.</p>}
      </Card>
    </div>
  );
}



/**
 * AI scoring could not run (no key, no credit, a provider error) but the recording and transcript are saved. Not an
 * error screen: "AI bahosi hali tayyor emas", the transcript and the recording, and "Qayta tekshirish" (the saved recording is
 * scored when the AI scorer is available). Docs: v1-plan.md, "AI scoring and teacher marking are built side by side".
 */
function AiPendingResult({
  state,
  recordHref,
  audio,
  onTryAgain,
  isRetrying,
  retryError,
  demo,
}: {
  state: Extract<ResultPageState, { kind: "failed" }>;
  recordHref?: ActionTarget;
  audio?: AnswerAudio | null;
  onTryAgain?: (() => void) | null;
  isRetrying: boolean;
  retryError: string | null;
  demo: boolean;
}) {
  const canCheck = Boolean(onTryAgain);
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4">
      <Card aria-labelledby="result-title" data-testid="ai-not-ready">
        {demo && <DemoLabel className="mb-3" />}
        <p className="text-caption text-fg-muted">Natijangiz · {state.task.title}</p>
        <h1 id="result-title" className="mt-2 text-title font-medium tracking-[-0.01em] text-fg">
          AI bahosi hali tayyor emas
        </h1>
        <p className="mt-2 text-body text-fg">
          Yozuvingiz va aytganlaringiz saqlangan. AI bahosi hozir mavjud emas, shuning uchun hali ball yo’q.
          {canCheck ? " Birozdan keyin qayta tekshiring: yozuvingiz yangi javobsiz baholanadi." : ""}
        </p>
        {retryError && (
          <p role="alert" className="mt-3 rounded-tile bg-well p-3 text-body text-fg">
            <span className="font-semibold">Bo’lmadi.</span> {retryError}
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          {canCheck ? (
            <>
              <PillAction onClick={onTryAgain!} icon="retry" size="lg" disabled={isRetrying} className="w-full sm:w-auto">
                {isRetrying ? "Tekshirilmoqda…" : "Qayta tekshirish"}
              </PillAction>
              <Action target={recordHref ?? practiceHref(state.task)} variant="quiet" icon="mic" className="w-full sm:w-auto">
                Qayta yozib olish
              </Action>
            </>
          ) : (
            <Action target={recordHref ?? practiceHref(state.task)} icon="mic" className="w-full sm:w-auto">
              Qayta yozib olish
            </Action>
          )}
        </div>
      </Card>
      <AnswerCard transcript={state.transcript} durationMs={state.durationMs} audio={audio} empty="Matn yo’q." />
    </div>
  );
}

/** The grey note beside "Shu maqsad bilan qayta urinish": how many retries are left (domain/credits.ts). */
export function RetryNote({ text }: { text: string }) {
  return (
    <span className="self-center text-label text-fg-muted" data-testid="retry-note">
      {text}
    </span>
  );
}
