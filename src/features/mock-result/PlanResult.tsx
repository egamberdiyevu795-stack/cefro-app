import Link from "next/link";
import { Card, Icon, PillButton, cx, styles } from "@/components/ds";
import { PhraseText } from "@/features/explain/PhraseText";
import { ScoreScale } from "@/features/score-plan/ScoreScale";
import { PLAN_MAX } from "@/domain/speaking/score-plan";
import { MOCK_PLAN_COPY } from "./plan-copy";
import type { MockAdvice, MockResultView, MockRowView } from "./view-model";

/*
 * The mock result against the student's own score plan (Umid's drawing 6, 26 Dec): the score on the scale, the one part to
 * raise next, then the four parts with the goal line. Without a plan of their own the line is the recommended B2 plan and is
 * called "tavsiya", never "maqsad": nobody is shown a goal they did not choose.
 */
const markWord = (own: boolean) => (own ? MOCK_PLAN_COPY.goal : MOCK_PLAN_COPY.recommended);

export function ScoreCard({ view }: { view: MockResultView }) {
  const { total, goal } = view;
  const teacher = view.levels.find((l) => l.name !== "CEFRO");
  if (!total) return null;
  return (
    <Card aria-labelledby="mock-result-title" data-testid="mock-level">
      <h1 id="mock-result-title" className="text-label font-medium text-fg-muted">
        {view.title}
        {view.placeText && <span data-testid="mock-place">{" · "}{view.placeText}</span>}
      </h1>
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="flex items-baseline gap-1.5" data-testid="level-cefro">
          <span className="text-stat font-semibold tracking-[-0.03em] tabular-nums">{total.score}</span>
          <span className="text-body text-fg-muted">/ 75 · {total.level}</span>
        </p>
        <p className="text-label text-fg-muted">
          jami {total.raw} / {PLAN_MAX} ball
        </p>
      </div>
      {teacher?.value && (
        <p className="mt-1 text-body font-medium text-fg" data-testid="level-teacher">
          {teacher.name}: {teacher.score !== null && `${teacher.score} / 75 · `}
          {teacher.value}
        </p>
      )}
      <ScoreScale score={total.score} mark={goal.score} label={`${markWord(goal.own)} ${goal.score}`} />
      {/* The scale is only drawn: the goal in words, for a screen reader. */}
      <p className="sr-only">
        {markWord(goal.own)}: {goal.score} / 75
      </p>
      {total.headline && (
        <h2 className="mt-4 text-title font-semibold tracking-[-0.01em] text-fg" data-testid="plan-next">
          {total.headline}
        </h2>
      )}
      <p className="mt-1 text-label text-fg-muted" data-testid="mock-line">
        {view.line}
      </p>
    </Card>
  );
}

/** The one part to raise next: what it brings, what is missing, the sentence, then the part's own page and the retry. */
export function AdviceCard({ advice, retryNote }: { advice: MockAdvice; retryNote: string | null }) {
  const { report, say } = advice;
  const { main, missing } = report;
  return (
    <Card aria-labelledby="mock-advice-title" data-testid="mock-advice" data-part={advice.part} data-main={main.key}>
      <p className="mb-3 inline-flex rounded-full bg-accent-soft px-3 py-1 text-label font-semibold text-accent-strong" data-testid="advice-label">
        {advice.reach !== null ? MOCK_PLAN_COPY.easiest : MOCK_PLAN_COPY.nextStep}
      </p>
      <h2 id="mock-advice-title" className="text-title font-semibold tracking-[-0.01em] text-fg">
        {MOCK_PLAN_COPY.adviceTitle(advice.partLabel, advice.points)}
      </h2>
      {(advice.result || advice.reach !== null) && (
        <p className="mt-1 text-body text-fg">
          {[advice.result && MOCK_PLAN_COPY.adviceResult(advice.result.score, advice.result.level), advice.reach !== null && MOCK_PLAN_COPY.reach(advice.reach)].filter(Boolean).join(" ")}
        </p>
      )}
      {missing ? (
        <p className="mt-3 text-body text-fg" data-testid="advice-why">
          {missing.text}
        </p>
      ) : (
        <>
          <p className="mt-3 text-body font-semibold text-fg" data-testid="advice-why">
            {main.problem}
          </p>
          {main.quote && (
            <p className="mt-1 text-body text-fg-muted">
              Siz shunday dedingiz:{" "}
              <span lang="en" className="text-fg">
                “{main.quote}”
              </span>
            </p>
          )}
          {main.action && <p className="mt-1 text-body text-fg">{main.action}</p>}
        </>
      )}
      {say.length > 0 && (
        <ul className="mt-4 grid gap-4">
          {say.map((line) => (
            <li key={line.pattern}>
              <PhraseText line={line} className="text-lead leading-[1.875rem]" />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 grid gap-2">
        {advice.detailHref && (
          <PillButton href={advice.detailHref} size="lg" className="w-full">
            {say.length > 0 ? MOCK_PLAN_COPY.learn(say.length) : MOCK_PLAN_COPY.details}
          </PillButton>
        )}
        {advice.retryHref && (
          <PillButton href={advice.retryHref} variant="quiet" icon="retry" size="lg" className="w-full">
            {MOCK_PLAN_COPY.retry(advice.partLabel)}
          </PillButton>
        )}
        {advice.retryHref && retryNote && (
          <p className="text-center text-label text-fg-muted" data-testid="retry-note">
            {retryNote}
          </p>
        )}
      </div>
      {/* The price page promises the lesson for the mistake: named here, one tap away (29 Dec). None when no lesson teaches it. */}
      {report.lessonFits && (
        <Link href={main.lessonHref} className={cx("-mx-2 mt-3 flex min-h-11 items-center justify-between gap-3 rounded-tile px-2 py-2 transition-colors hover:bg-well", styles.FOCUS_RING)} data-testid="advice-lesson">
          <span>
            <span className="block text-label text-fg-muted">{MOCK_PLAN_COPY.lesson}</span>
            <span className="block text-body font-semibold text-fg">{main.lesson.title}</span>
          </span>
          <Icon name="chevronDown" size={16} className="-rotate-90 shrink-0 text-fg-subtle" />
        </Link>
      )}
    </Card>
  );
}

export function PlanParts({ view, children }: { view: MockResultView; children?: React.ReactNode }) {
  return (
    <Card aria-labelledby="mock-parts-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="mock-parts-title" className="text-title font-semibold tracking-[-0.01em] text-fg">
          {MOCK_PLAN_COPY.parts}
        </h2>
        <span aria-hidden="true" className="flex items-center gap-2 text-label text-fg-muted">
          <span className="h-4 w-[3px] rounded-full bg-fg" />
          {markWord(view.goal.own)}
        </span>
      </div>
      <ul className="mt-3 divide-y divide-line border-t border-line" data-testid="mock-parts">
        {view.rows.map((row) => (
          <PartRow key={row.part} row={row} own={view.goal.own} />
        ))}
      </ul>
      {children}
    </Card>
  );
}

function PartRow({ row, own }: { row: MockRowView; own: boolean }) {
  const open = row.detailHref !== null && (row.state === "scored" || row.state === "not_scored");
  const short = row.points ? row.goal - row.points.band : 0;
  const body = (
    <>
      <span className="flex items-center justify-between gap-3">
        <span className="text-body font-semibold text-fg">{row.partLabel}</span>
        <span className="flex items-center gap-1.5">
          {row.points ? (
            <span className="text-body text-fg-muted" data-testid="part-level">
              <span className="font-semibold tabular-nums text-fg">{row.points.band}</span> / {row.points.max}
            </span>
          ) : (
            <span className="text-label text-fg" data-testid="part-status">
              {row.status}
            </span>
          )}
          {open && <Icon name="chevronDown" size={16} className="-rotate-90 shrink-0 text-fg-subtle" />}
        </span>
      </span>
      {row.points && <PointsBar band={row.points.band} max={row.points.max} goal={row.goal} />}
      {own && short > 0 && (
        <span className="mt-2 block text-label text-fg" data-testid="part-to-goal">
          {MOCK_PLAN_COPY.toGoal(short)}
        </span>
      )}
      {row.teacherLevel && (
        <span className="mt-2 block text-label text-fg" data-testid="part-teacher">
          Ustozingiz: {row.teacherLevel}
        </span>
      )}
    </>
  );
  return (
    <li data-part={row.part} data-state={row.state}>
      {open ? (
        <Link href={row.detailHref!} aria-label={`Batafsil ko’rish: ${row.partLabel}`} className={cx("-mx-2 block rounded-tile px-2 py-3 transition-colors hover:bg-well", styles.FOCUS_RING)} data-testid="part-details">
          {body}
        </Link>
      ) : (
        <div className="py-3">{body}</div>
      )}
    </li>
  );
}

/** One segment per point: blue is scored, outlined is what the plan still asks for, the black line is the goal. */
function PointsBar({ band, max, goal }: { band: number; max: number; goal: number }) {
  return (
    <span className="relative mt-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${max}, minmax(0, 1fr))` }} aria-hidden="true">
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={cx("h-2 rounded-full", i < band ? "bg-accent" : i < goal ? "border-2 border-accent" : "bg-well")} />
      ))}
      {goal > 0 && <span className="absolute -top-1.5 h-5 w-[3px] -translate-x-1/2 rounded-full bg-fg" style={{ left: `calc(${(goal / max) * 100}% + ${goal === max ? -1.5 : (goal * 6) / max - 3}px)` }} />}
    </span>
  );
}
