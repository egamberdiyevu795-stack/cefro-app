import Link from "next/link";
import { Card, CardHeader, Icon, PillButton, ScoringLabel, Thumb, cx, styles } from "@/components/ds";
import { FIRST_VISIT, minutesLabel } from "@/features/dashboard/mock-data";
import { mockLink } from "@/features/demo/demo-mode";
import { levelOfBand, type BandChart, type FilterOption, type HistoryRow, type HistoryView } from "./view-model";

/*
 * The History page (`/history`), on the design system. Server-rendered: the filter and "Ko’proq ko’rsatish" are links, so the
 * page works without JavaScript and a filtered view has its own address.
 *
 * Desktop: [filter] then [Your attempts] | [Band over time]. Phone: filter, chart, list.
 * No black button except the empty state's "Birinchi mashqingizni boshlang".
 */
export function HistoryContent({ view, mock = false }: { view: HistoryView; mock?: boolean }) {
  if (view.total === 0) return <EmptyHistory mock={mock} />;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.44fr)] lg:items-start">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 lg:col-span-2">
        <h1 className="text-heading font-semibold tracking-[-0.01em] text-fg">Tarix</h1>
        {view.filters.length > 0 && <PartFilter options={view.filters} />}
      </div>
      {view.chart && <BandChartCard chart={view.chart} className="lg:col-start-2 lg:row-start-2" />}
      <AttemptsCard view={view} className={cx("lg:col-start-1 lg:row-start-2", !view.chart && "lg:col-span-2")} />
    </div>
  );
}

/**
 * "Hammasi" and each part the student has tried, each with its own count. Links, so each filtered view has its own address.
 * Not rendered at all when there is nothing to filter (the view-model returns no options then).
 */
export function PartFilter({ options }: { options: readonly FilterOption[] }) {
  return (
    <nav aria-label="Qism bo’yicha saralash">
      <ul className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <li key={o.id} className="min-w-[30%] flex-1 sm:min-w-0 sm:flex-none">
            <Link
              href={o.href}
              aria-current={o.active ? "true" : undefined}
              scroll={false}
              className={cx(
                "inline-flex h-9 w-full items-center justify-center gap-1 rounded-full px-3 text-label transition-colors sm:w-auto",
                styles.FOCUS_RING,
                o.active ? "bg-card font-semibold text-fg shadow-card" : "text-fg-muted hover:bg-well hover:text-fg",
              )}
            >
              {o.active && <Icon name="check" size={14} />}
              {o.label}
              {/* Inherits the chip's own colour: a lighter grey at this size fails the contrast floor. */}
              <span className="tabular-nums opacity-70">{o.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function AttemptsCard({ view, className }: { view: HistoryView; className?: string }) {
  const mocksOnly = view.filter === "mocks";
  const count = `${view.matching} ta ${mocksOnly ? "mock imtihon" : "urinish"}`;
  return (
    <Card aria-labelledby="history-title" className={className}>
      <CardHeader id="history-title" title={mocksOnly ? "Mock imtihonlaringiz" : "Urinishlaringiz"} action={<span className="text-label text-fg-muted">{count}</span>} />
      <ul className="-my-1">
        {view.rows.map((row, i) => (
          <AttemptRow key={row.id} row={row} tone={((i % 4) + 1) as 1 | 2 | 3 | 4} />
        ))}
      </ul>
      {view.moreHref && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <span className="text-label text-fg-muted">
            {view.matching} tadan {view.rows.length} tasi ko’rsatilmoqda
          </span>
          <PillButton href={view.moreHref} variant="quiet" size="sm">
            Ko’proq ko’rsatish
          </PillButton>
        </div>
      )}
    </Card>
  );
}

const ROW_COLUMNS = "grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_5.5rem]";

/**
 * One attempt. The whole row opens its result page. Phone: title, "Part 2 · date", the retry line; the level on the
 * right with its band under it. Wider: the date gets its own column.
 */
export function AttemptRow({ row, tone, menu }: { row: HistoryRow; tone: 1 | 2 | 3 | 4; menu?: React.ReactNode }) {
  if (row.mock) return <MockHistoryRow row={row} mock={row.mock} tone={tone} menu={menu} />;
  return (
    <li className="flex items-center gap-1">
      <Link
        href={row.href}
        className={cx("-mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-tile px-2 py-2.5 transition-colors hover:bg-well", styles.FOCUS_RING)}
      >
        <Thumb tone={tone} size={30}>
          <Icon name={row.retry ? "retry" : "mic"} size={14} />
        </Thumb>
        <span className={cx("grid min-w-0 flex-1 items-center gap-x-4 gap-y-1", ROW_COLUMNS)}>
          <span className="min-w-0">
            <span className="block text-body font-semibold text-fg sm:truncate">{row.title}</span>
            <span className="block text-caption text-fg-muted">
              {row.partLabel ?? "Mashq"}
              <span className="sm:hidden"> · {row.date}</span>
            </span>
            {row.retry && <RetryLine goal={row.retry.goal} />}
          </span>
          <Outcome row={row} />
          <span className="hidden text-label text-fg-muted sm:block sm:text-right">{row.date}</span>
        </span>
        {/* Every row opens its result: the same arrow as a mock exam row, so they all look clickable. */}
        <Icon name="chevronDown" size={16} className="-rotate-90 shrink-0 text-fg-subtle" />
      </Link>
      {menu}
    </li>
  );
}

/**
 * A full mock exam: one row in the same columns as an attempt: "Mock imtihon" and what it is ("Speaking only · 4 parts · At
 * home", or for one that was not finished the parts it has), the estimate or its status in the result column, the date at
 * the right. Its own icon (the four parts stacked) tells it from a single practice. Opens the mock result.
 */
function MockHistoryRow({ row, mock, tone, menu }: { row: HistoryRow; mock: NonNullable<HistoryRow["mock"]>; tone: 1 | 2 | 3 | 4; menu?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-1" data-testid="history-mock" data-status={mock.status}>
      <Link
        href={row.href}
        className={cx("-mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-tile px-2 py-2.5 transition-colors hover:bg-well", styles.FOCUS_RING)}
      >
        <Thumb tone={tone} size={30}>
          <Icon name="layers" size={14} />
        </Thumb>
        <span className={cx("grid min-w-0 flex-1 items-center gap-x-4 gap-y-1", ROW_COLUMNS)}>
          <span className="min-w-0">
            <span className="block text-body font-semibold text-fg sm:truncate">Mock imtihon</span>
            <span className="block text-caption text-fg-muted">
              {mock.caption}
              <span className="sm:hidden"> · {row.date}</span>
            </span>
          </span>
          <MockOutcome mock={mock} />
          <span className="hidden text-label text-fg-muted sm:block sm:text-right">{row.date}</span>
        </span>
        <Icon name="chevronDown" size={16} className="-rotate-90 shrink-0 text-fg-subtle" />
      </Link>
      {menu}
    </li>
  );
}

/** The mock's level in bold, or what stands in its place: "Baholanmoqda…" with its label, otherwise quiet text. */
function MockOutcome({ mock }: { mock: NonNullable<HistoryRow["mock"]> }) {
  if (mock.level) {
    return (
      <span className="justify-self-end text-right sm:justify-self-start sm:text-left" data-testid="history-mock-level">
        <span className="block text-body font-semibold text-fg">{mock.level}</span>
      </span>
    );
  }
  if (mock.pending === "Baholanmoqda…") return <ScoringLabel className="justify-self-end sm:justify-self-start" />;
  return <span className="justify-self-end text-right text-label text-fg-muted sm:justify-self-start sm:text-left">{mock.pending}</span>;
}

/** "Qayta urinish", then "Maqsadga erishildi" (check) or "Hali yo’q" (half circle) once the retry is scored. Never colour alone. */
function RetryLine({ goal }: { goal: "Maqsadga erishildi" | "Hali yo’q" | null }) {
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-fg-muted">
      <span className="rounded-full bg-well px-2 font-medium text-fg">Qayta urinish</span>
      {goal && (
        // 15 Dec (owner's reference): a reached goal is the soft green pill, like the reference's "+12%" badge; the icon stays, so not colour alone.
        <span className={cx("inline-flex items-center gap-1", goal === "Maqsadga erishildi" ? "rounded-full bg-good px-2 font-medium text-fg" : "text-fg")}>
          <Icon name={goal === "Maqsadga erishildi" ? "check" : "partly"} size={12} className={goal === "Maqsadga erishildi" ? "text-key" : "text-fg-subtle"} />
          {goal}
        </span>
      )}
    </span>
  );
}

function Outcome({ row }: { row: HistoryRow }) {
  const { outcome } = row;
  if (outcome.kind === "scoring") return <ScoringLabel className="justify-self-end sm:justify-self-start" />;
  if (outcome.kind === "not_scored") return <span className="justify-self-end text-label text-fg-muted sm:justify-self-start">Baholanmagan</span>;
  return (
    <span className="justify-self-end text-right sm:justify-self-start sm:text-left">
      <span className="block text-body font-semibold text-fg">{outcome.level}</span>
      <span className="block whitespace-nowrap text-caption text-fg-muted">
        Ball {outcome.band} · {outcome.bandLabel}
      </span>
    </span>
  );
}

/**
 * Band over time for one part: one accent line, a dashed target line, the bands as a quiet scale. Text is HTML (so it
 * never scales below 11 px); only the line is SVG. Hovering a point shows its date and band; screen readers get a
 * table of every point.
 */
export function BandChartCard({ chart, className }: { chart: BandChart; className?: string }) {
  const { points, bandMax, targetBand } = chart;
  const bands = Array.from({ length: bandMax + 1 }, (_, i) => bandMax - i);
  const y = (band: number) => (1 - band / bandMax) * 100;
  const x = (i: number) => (points.length === 1 ? 50 : (i / (points.length - 1)) * 100);
  const latest = points[points.length - 1];
  const targetLabel = `Maqsad · Ball ${targetBand}`;

  return (
    <Card aria-labelledby="chart-title" className={className}>
      <CardHeader id="chart-title" title="Ball o’zgarishi" action={<span className="text-label text-fg-muted">{chart.partLabel}</span>} />
      <p className="text-caption text-fg-muted">Eng so’nggi</p>
      <p className="mt-0.5 text-body text-fg">
        <span className="font-semibold">{levelOfBand(latest.label)}</span> · Ball {latest.band} · {latest.label}
        <span className="text-fg-muted"> · maqsad: Ball {targetBand}</span>
      </p>

      <figure className="mt-5" aria-labelledby="chart-caption">
        <figcaption id="chart-caption" className="sr-only">
          {chart.partLabel}: har bir baholangan urinish balli ({bandMax} dan), eng eskisi birinchi. {targetLabel}.
        </figcaption>
        <div aria-hidden="true" className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2">
          {/* Band scale */}
          <div className="relative h-44">
            {bands.map((b) => (
              <span key={b} className="absolute right-0 -translate-y-1/2 text-caption text-fg-muted" style={{ top: `${y(b)}%` }}>
                {b}
              </span>
            ))}
          </div>
          {/* Plot */}
          <div className="relative h-44">
            {bands.map((b) => (
              <span key={b} className="absolute inset-x-0 border-t border-line" style={{ top: `${y(b)}%` }} />
            ))}
            <span className="absolute inset-x-0 border-t-2 border-dashed border-fg-muted" style={{ top: `${y(targetBand)}%` }} />
            <div className="absolute inset-x-3 inset-y-0">
              <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
                <polyline
                  points={points.map((p, i) => `${x(i)},${y(p.band)}`).join(" ")}
                  fill="none"
                  stroke="var(--color-accent)"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {points.map((p, i) => (
                <span
                  key={p.id}
                  className="group absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                  style={{ left: `${x(i)}%`, top: `${y(p.band)}%` }}
                >
                  <span className="size-2.5 rounded-full border-2 border-card bg-accent" />
                  <span
                    className={cx(
                      "pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-tile border border-line bg-card px-2 py-1 text-caption text-fg shadow-card group-hover:block",
                      i === 0 ? "left-0" : i === points.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2",
                    )}
                  >
                    {p.date} · Ball {p.band} · {p.label}
                  </span>
                </span>
              ))}
            </div>
          </div>
          {/* Dates: first and last */}
          <span />
          <div className="mt-2 flex justify-between text-caption text-fg-muted">
            <span>{points[0].date}</span>
            {points.length > 1 && <span>{latest.date}</span>}
          </div>
        </div>
        {/* Key: the target is a dashed line, named here so it never sits on top of the band line. */}
        <div aria-hidden="true" className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-fg-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-accent" />
            Ballingiz
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-fg-muted" />
            {targetLabel}
          </span>
        </div>
        <table className="sr-only">
          <thead>
            <tr>
              <th scope="col">Sana</th>
              <th scope="col">Ball</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.id}>
                <td>{p.date}</td>
                <td>
                  Ball {p.band} · {p.label}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </figure>
      {chart.olderHidden > 0 && <p className="mt-3 text-caption text-fg-muted">Oxirgi {points.length} ta baholangan urinishingiz.</p>}
    </Card>
  );
}

/** No attempts yet: one line of what the page will show, and the screen's one black action. */
export function EmptyHistory({ mock = false }: { mock?: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-4">
      <h1 className="text-heading font-semibold tracking-[-0.01em] text-fg">Tarix</h1>
      <Card aria-labelledby="empty-title" className="flex flex-col items-start">
        <h2 id="empty-title" className="text-stat font-semibold tracking-[-0.03em] text-fg">
          Hali urinishlar yo’q
        </h2>
        <p className="mt-3 max-w-md text-body text-fg-muted">
          Yozib olgan har bir javobingiz daraja va ball bilan shu yerda ko’rinadi, shunda qanday rivojlanayotganingizni ko’rasiz.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <PillButton href={mockLink(FIRST_VISIT.href, mock)}>Birinchi mashqingizni boshlang</PillButton>
          <span className="text-label text-fg-muted">{minutesLabel(FIRST_VISIT.minutes)}</span>
        </div>
      </Card>
    </div>
  );
}
