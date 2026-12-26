"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Card, CardHeader, DemoLabel, Icon, PillButton, cx, styles } from "@/components/ds";
import { PRICING_COPY } from "@/content/copy/uz";
import { fetchMockResult } from "@/features/speaking-practice/lib/api-client";
import type { MockResultSource } from "./part-source";
import { buildMockResultView, type FixView, type LevelTile, type MockQuickWinsView, type MockResultView, type MockRowView } from "./view-model";
import { PlanCard } from "@/features/explain/PlanCard";
import { focusLessonHref, withMockLinks } from "@/features/explain/href";
import { TeacherReportCard } from "@/features/explain/TeacherReportCard";
import type { TeacherReport } from "@/features/explain/teacher-report";
import { examPartLabel } from "@/domain/speaking/exam-part";

import { QUICK_WIN_UI } from "@/features/explain/quick-win-copy";
import { PracticeButton } from "@/features/shortcuts/ShortcutActions";

/** Mock mode keeps every lesson link in mock mode. */
function withDemoLinks(report: TeacherReport): TeacherReport {
  return withMockLinks(report);
}

/** How often a mock with parts still being scored asks for news. Each poll is one small read of the student's own mock. */
const POLL_MS = 3000;

/**
 * The mock result page (docs/v1-plan.md, step 4; docs/design-system.md, "Mock natijasi"): the speaking-only estimate with its
 * line and, beside it, the teacher's level when there is one; one row per part that fills in when scored; the biggest fix
 * across the mock. While a part is still being scored the page asks the server again every few seconds (real mocks only: the
 * demo has nothing to wait for). One black button: "Shu maqsad bilan qayta urinish", else "Mashq sahifasiga qaytish".
 */
export function MockResult({
  initial,
  demo = false,
  practiceHref,
  pricingHref,
  retryNote = null,
  explain = false,
  quickWins = false,
  after = null,
  coach = null,
}: {
  /** "Cefro tushuntirib bersin", under the level once every part is scored; null for who may not use it. */
  coach?: React.ReactNode;
  /** Shown under the buttons once the mock is scored (not in the demo): the feedback question and the "Fikr bildirish" link. */
  after?: React.ReactNode;
  /** QUICK_WINS (server/explain/flag.ts): one quick win and one lesson instead of the plan's steps (docs/quick-wins.md). Needs `explain`. */
  quickWins?: boolean;
  /** EXPLAIN_V2 (server/explain/flag.ts): the "Sizning rejangiz" plan card instead of the generic mock fix. Default off. */
  explain?: boolean;
  initial: MockResultSource;
  demo?: boolean;
  practiceHref: string;
  /** The paywall ("Yana mock"). */
  pricingHref: string;
  /** Next to "Shu maqsad bilan qayta urinish": the retries left ("2 ta qayta urinish qoldi"); null: nothing shown. */
  retryNote?: string | null;
}) {
  const [source, setSource] = useState(initial);
  const built = buildMockResultView(source);
  const view = explain ? built : { ...built, plan: null, quickWins: null };
  const showQuickWins = explain && quickWins && view.quickWins !== null;
  const waiting = view.scoring && !demo;

  useEffect(() => {
    if (!waiting) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const { result } = await fetchMockResult(source.id);
        if (cancelled) return;
        setSource(result);
        if (!result.parts.some((p) => p.state === "scoring")) return;
      } catch {
        // A blip: ask again. The rows already on screen stay.
      }
      if (!cancelled) timer = setTimeout(() => void poll(), POLL_MS);
    };
    timer = setTimeout(() => void poll(), POLL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [waiting, source.id]);

  // When the last part lands, say so for screen readers: the waiting card is replaced by the estimate.
  const wasScoring = useRef(view.scoring);
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    if (wasScoring.current && !view.scoring) setAnnounce("Taxminiy bahoingiz tayyor.");
    wasScoring.current = view.scoring;
  }, [view.scoring]);

  const hasRetry = Boolean(view.fix?.retryHref);
  // The ways on stand at the end of the parts card: every button of the app is inside a card.
  const parts = (
    <PartsCard rows={view.rows} quickWins={showQuickWins}>
      <div className="mt-5 flex flex-col gap-2 border-t border-line pt-5 sm:flex-row">
        <PillButton href={practiceHref} variant={(hasRetry && !view.plan) || view.scoring ? "quiet" : "primary"} size="lg" className="w-full sm:w-auto">
          Mashq sahifasiga qaytish
        </PillButton>
        <PillButton href={pricingHref} variant="quiet" size="lg" className="w-full sm:w-auto">
          {PRICING_COPY.anotherMock}
        </PillButton>
      </div>
    </PartsCard>
  );
  return (
    <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start" data-testid="mock-result" data-status={view.status}>
      {demo && <DemoLabel variant="result" className="w-fit bg-card lg:col-span-2" />}
      <p role="status" className="sr-only">
        {announce}
      </p>
      <div className="grid gap-4">
        {view.scoring ? <WaitingCard view={view} /> : <LevelCard view={view} />}
        {!view.scoring && view.rows.some((r) => r.state === "scored") && coach}
        {view.plan && <PlanCard plan={view.plan} demo={demo} steps={!showQuickWins} />}
        {showQuickWins && view.quickWins && (view.quickWins.report ? <TeacherReportCard report={demo ? withDemoLinks(view.quickWins.report) : view.quickWins.report} partLabel={examPartLabel(view.quickWins.report.part)} /> : <QuickWinsCards view={view.quickWins} demo={demo} />)}
        {!view.plan && parts}
      </div>
      <div className="grid gap-4">
        {/* With a plan there is no fix card: the four parts stand beside it, so the right half is never empty. */}
        {view.plan && parts}
        {!view.plan && <FixCard view={view} retryNote={demo ? null : retryNote} />}
        {!view.scoring && !demo && after}
      </div>
    </div>
  );
}

/**
 * While any part is still being scored: the confirmation that the mock was handed in, how many parts are in, an honest
 * word about the wait, and something useful to do meanwhile (read a finished part's feedback). No black button, no
 * "estimate not ready" twice: the estimate card takes this place when the last part lands.
 */
function WaitingCard({ view }: { view: MockResultView }) {
  const total = view.rows.length;
  const done = view.rows.filter((r) => r.state !== "scoring").length;
  const readNow = [...view.rows].reverse().find((r) => r.state === "scored" && r.detailHref);
  return (
    <Card aria-labelledby="mock-result-title" data-testid="mock-waiting">
      <p className="text-label font-medium text-fg-muted">
        {view.title}
        {view.placeText && <span data-testid="mock-place">{" · "}{view.placeText}</span>}
      </p>
      <h1 id="mock-result-title" className="mt-1 flex items-center gap-2 text-title font-medium tracking-[-0.01em] text-fg">
        <Icon name="check" size={20} className="text-fg-subtle" />
        Mock topshirildi
      </h1>
      <div
        role="progressbar"
        aria-label="Baholangan qismlar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="mt-4 flex gap-1.5"
        data-testid="mock-progress"
      >
        {view.rows.map((row) => (
          <span key={row.part} className={cx("h-1.5 flex-1 rounded-full", row.state === "scoring" ? "bg-well" : "bg-primary")} />
        ))}
      </div>
      <p className="mt-2 text-body font-medium text-fg" data-testid="mock-progress-text">
        {total} qismdan {done} tasi baholandi
      </p>
      {view.headline.kind === "not_ready" && (
        <p className="mt-1 text-body text-fg-muted" data-testid="mock-not-ready">
          {view.headline.reason}
        </p>
      )}
      <p className="mt-3 text-body text-fg-muted">
        Uzun javoblarni sinchiklab baholash bir necha daqiqa oladi. Bu yerda kutishingiz shart emas: taxminiy bahoingiz tayyor bo’lgach, Tarix sahifasida bo’ladi.
      </p>
      {readNow && (
        <Link
          href={readNow.detailHref!}
          data-testid="mock-read-now"
          className={cx("mt-1 inline-flex min-h-11 items-center gap-1 text-label font-medium text-fg underline underline-offset-2", styles.FOCUS_RING)}
        >
          Kutayotganingizda: {readNow.partLabel} bo’yicha fikrni o’qing
          <Icon name="chevronDown" size={14} className="-rotate-90 text-fg-subtle" />
        </Link>
      )}
      <div className="mt-4 flex items-end gap-3" aria-hidden="true">
        <span className="text-label font-medium text-fg-muted">CEFRO:</span>
        <span className="h-10 w-24 rounded-tile bg-well motion-safe:animate-pulse" />
      </div>
      <p className="mt-4 text-body text-fg" data-testid="mock-line">
        {view.line}
      </p>
    </Card>
  );
}

/** "CEFRO: B2" and, when a teacher rated, "Your teacher: B2" beside it. Never one instead of the other. */
function LevelCard({ view }: { view: MockResultView }) {
  const { headline } = view;
  return (
    <Card aria-labelledby="mock-result-title" data-testid="mock-level">
      <p className="text-label font-medium text-fg-muted">
        {view.title}
        {view.placeText && (
          <span data-testid="mock-place">
            {" · "}
            {view.placeText}
          </span>
        )}
      </p>
      <h1 id="mock-result-title" className="mt-1 text-title font-medium tracking-[-0.01em] text-fg">
        {headline.kind === "level" ? "Taxminiy speaking darajangiz" : headline.title}
      </h1>
      {view.notFinishedNote && (
        <p className="mt-3 text-body text-fg" data-testid="mock-not-finished">
          {view.notFinishedNote}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3" data-testid="mock-levels">
        {view.levels.map((tile) => (
          <Tile key={tile.name} tile={tile} />
        ))}
      </div>
      {headline.kind === "not_ready" && (
        <p className="mt-3 text-body text-fg-muted" data-testid="mock-not-ready">
          {headline.reason}
        </p>
      )}
      <p className="mt-4 text-body text-fg" data-testid="mock-line">
        {view.line}
      </p>
    </Card>
  );
}

function Tile({ tile }: { tile: LevelTile }) {
  const testId = tile.name === "CEFRO" ? "level-cefro" : "level-teacher";
  return (
    <div className="flex flex-col gap-1">
      <p className="flex items-baseline gap-2" data-testid={testId}>
        <span className="text-label font-medium text-fg-muted">{tile.name}:</span>{" "}
        {tile.value ? (
          <span className="text-stat font-semibold tracking-[-0.03em] text-fg">{tile.value}</span>
        ) : (
          <span className="text-lead font-medium text-fg">Taxminiy baho hali tayyor emas</span>
        )}
      </p>
      {tile.value && tile.score !== null && (
        <p className="text-body font-medium text-fg" data-testid={`${testId}-score`}>
          Speaking: {tile.score} / 75
        </p>
      )}
    </div>
  );
}

function PartsCard({ rows, quickWins, children }: { rows: readonly MockRowView[]; quickWins: boolean; children?: React.ReactNode }) {
  return (
    <Card aria-labelledby="mock-parts-title">
      <CardHeader id="mock-parts-title" title="To’rtta qismingiz" />
      <ul className="-my-1 divide-y divide-line" aria-live="polite" data-testid="mock-parts">
        {rows.map((row) => (
          <PartRow key={row.part} row={row} quickWins={quickWins} />
        ))}
      </ul>
      {children}
    </Card>
  );
}

function PartRow({ row, quickWins }: { row: MockRowView; quickWins: boolean }) {
  const open = row.detailHref !== null && (row.state === "scored" || row.state === "not_scored");
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-fg">
          {row.partLabel} · {row.name}
        </span>
        {row.taskTitle && <span className="block truncate text-caption text-fg-muted">{row.taskTitle}</span>}
        {quickWins && row.quickWinCount !== null && (
          <span className="block text-caption text-fg" data-testid="part-quick-wins">
            {QUICK_WIN_UI.quickWinsTitle}: {row.quickWinCount}
          </span>
        )}
        {row.teacherLevel && (
          <span className="block text-caption text-fg" data-testid="part-teacher">
            Ustozingiz: {row.teacherLevel}
          </span>
        )}
      </span>
      {row.cefro ? (
        <span className="shrink-0 text-right" data-testid="part-level">
          <span className="block text-body font-semibold text-fg">{row.cefro.level}</span>
          <span className="block whitespace-nowrap text-caption text-fg-muted">{row.cefro.bandText}</span>
        </span>
      ) : (
        <span className="inline-flex shrink-0 items-center gap-1.5 text-label text-fg" data-testid="part-status">
          {row.state === "scoring" && <Icon name="scoring" size={14} className="text-fg-subtle" />}
          {row.status}
        </span>
      )}
      {open && (
        <>
          <span className="hidden shrink-0 text-label font-medium text-fg sm:inline">Batafsil ko’rish</span>
          <Icon name="chevronDown" size={16} className="-rotate-90 shrink-0 text-fg-subtle" />
        </>
      )}
    </>
  );
  return (
    <li data-part={row.part} data-state={row.state}>
      {open ? (
        <Link
          href={row.detailHref!}
          aria-label={`Batafsil ko’rish: ${row.partLabel}`}
          className={cx("-mx-2 flex min-h-14 items-center gap-3 rounded-tile px-2 py-2.5 transition-colors hover:bg-well", styles.FOCUS_RING)}
          data-testid="part-details"
        >
          {body}
        </Link>
      ) : (
        <div className="flex min-h-14 items-center gap-3 py-2.5">{body}</div>
      )}
    </li>
  );
}

/** The weakest part's biggest fix, with its retry and its lesson where they exist. The retry is the page's one black button. */
function FixCard({ view, retryNote }: { view: MockResultView; retryNote: string | null }) {
  const { fix } = view;
  return (
    <Card aria-labelledby="mock-fix-title" data-testid="mock-fix">
      <CardHeader id="mock-fix-title" title="Mock bo’yicha asosiy tuzatish" />
      {fix ? (
        <Fix fix={fix} retryNote={retryNote} />
      ) : view.fixWaiting ? (
        <div>
          <p className="text-body text-fg-muted">Barcha qismlar baholangach, asosiy tuzatishingiz chiqadi.</p>
          <div className="mt-4 grid gap-2" aria-hidden="true">
            <span className="h-3 w-1/3 rounded-full bg-well motion-safe:animate-pulse" />
            <span className="h-3 w-full rounded-full bg-well motion-safe:animate-pulse" />
            <span className="h-3 w-4/5 rounded-full bg-well motion-safe:animate-pulse" />
          </div>
        </div>
      ) : (
        <p className="text-body text-fg-muted">Hech bir qism baholanmadi, shuning uchun hali ko’rsatiladigan tuzatish yo’q.</p>
      )}
    </Card>
  );
}

function Fix({ fix, retryNote }: { fix: FixView; retryNote: string | null }) {
  const view = fix.fix;
  return (
    <div>
      <p className="text-caption font-semibold text-fg-muted">
        {fix.partLabel} · {view.label}
      </p>
      {view.quote && (
        <>
          <p className="mt-3 text-caption font-semibold text-fg">{view.quoteLabel}</p>
          <blockquote className="mt-1 border-l-2 border-line pl-3 text-body text-fg">{view.quote}</blockquote>
        </>
      )}
      <p className="mt-3 text-caption font-semibold text-fg">{view.adviceLabel}</p>
      <p className="mt-1 text-body text-fg">{view.tryInstead}</p>
      {view.goal && (
        <>
          <p className="mt-3 text-caption font-semibold text-fg">Qayta urinish uchun maqsad</p>
          <p className="mt-1 text-body text-fg">{view.goal}</p>
        </>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {fix.retryHref && (
          <PillButton href={fix.retryHref} icon="retry" size="lg" className="w-full sm:w-auto">
            Shu maqsad bilan qayta urinish
          </PillButton>
        )}
        {fix.retryHref && retryNote && (
          <span className="text-label text-fg-muted" data-testid="retry-note">
            {retryNote}
          </span>
        )}
        {fix.lesson && (
          <PillButton href={fix.lesson.href} variant="quiet" icon="book" className="w-full sm:w-auto" label={`Qanday qilishni o’rganing: ${fix.lesson.title}`}>
            Qanday qilishni o’rganing
          </PillButton>
        )}
      </div>
      {fix.shortcuts.length > 0 && (
        <ul className="mt-5 space-y-3 border-t border-line pt-4" data-testid="mock-shortcuts">
          {fix.shortcuts.map((card) => (
            <li key={card.id} data-shortcut={card.id}>
              <p className="text-body font-semibold text-fg">{card.title}</p>
              <p className="mt-1 text-label text-fg-muted">{card.fix}</p>
              <PracticeButton shortcut={card.id} className="mt-2 w-full sm:w-auto" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * The two things a full mock shows, chosen separately (docs/quick-wins.md): the one quick win with the biggest point gain from any
 * part, and the one lesson for the part furthest below its target. Each card names its part ("Part 3 · Tezkor yutuq").
 */
function QuickWinsCards({ view, demo }: { view: MockQuickWinsView; demo: boolean }) {
  return (
    <>
      {view.quickWin && (
        <Card aria-label={`${view.quickWin.partLabel} · ${QUICK_WIN_UI.quickWinTitle}`} data-testid="mock-quick-win" data-quick-win={view.quickWin.quickWin.id}>
          <CardHeader title={`${view.quickWin.partLabel} · ${QUICK_WIN_UI.quickWinTitle}`} />
          <p className="text-body font-semibold text-fg">{view.quickWin.quickWin.text}</p>
          {view.quickWin.quickWin.quote && <blockquote className="mt-2 border-l-2 border-line pl-3 text-body text-fg">{view.quickWin.quickWin.quote}</blockquote>}
          {view.moreText && (
            <p className="mt-3 text-label text-fg-muted" data-testid="mock-quick-win-more">
              {view.moreText}
            </p>
          )}
        </Card>
      )}
      {view.lesson && (
        <Card aria-label={`${view.lesson.partLabel} · ${QUICK_WIN_UI.lessonTitle}`} data-testid="mock-lesson" data-step={view.lesson.lesson.step} data-kind={view.lesson.lesson.kind}>
          <CardHeader title={`${view.lesson.partLabel} · ${QUICK_WIN_UI.lessonTitle}`} />
          <p className="text-body text-fg">{view.lesson.line}</p>
          <PillButton href={focusLessonHref(view.lesson.part, view.lesson.lesson.step, demo)} variant="quiet" icon="book" className="mt-3 w-full sm:w-auto" label={view.lesson.lesson.title}>
            {view.lesson.lesson.title}
          </PillButton>
        </Card>
      )}
    </>
  );
}
