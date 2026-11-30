/**
 * The History page's view model: turns the student's own attempts (`HistoryAttempt`, newest first) into the list,
 * the part filter, the band-over-time chart and the "Ko’proq ko’rsatish" step. Pure and browser-safe; also feeds the
 * dashboard's Recent attempts, so both show the same rows.
 */
import { placeLabel, placeOfMock } from "@/domain/teacher/exam-laptop";
import { EXAM_PART_IDS, examPartLabel, isExamPartId, type ExamPartId } from "@/domain/speaking/exam-part";
import type { MockStatus } from "@/domain/speaking/full-mock";
import type { HistoryAttempt, HistoryMock } from "@/domain/speaking/history";
import type { PartBands } from "@/domain/speaking/mock-level";
import { estimateMockSpeaking } from "@/domain/speaking/mock-score";
import { GOAL_LABEL, goalOutcomeOf } from "@/features/result/view-model";

/** Rows shown at first; each "Ko’proq ko’rsatish" adds this many. */
export const PAGE_SIZE = 20;
/** The chart needs at least this many scored attempts of the part; below that it is hidden. */
export const CHART_MIN_POINTS = 3;
/** At most this many points, the latest ones. */
export const CHART_MAX_POINTS = 20;
/** Dates are shown in the exam's time zone (Uzbekistan), the same for every reader. */
const TIME_ZONE = "Asia/Tashkent";

/** "all", "mocks" (the mock exams only) or one part (every attempt of it, mock parts included). */
export type HistoryFilter = "all" | "mocks" | ExamPartId;

/** What a row shows where the level goes. There is no Passed/Failed: only a level, "Baholanmoqda…" or "Baholanmagan". */
export type RowOutcome =
  | { kind: "scored"; level: string; band: number; bandLabel: string }
  | { kind: "scoring" }
  | { kind: "not_scored" };

export interface HistoryRow {
  id: string;
  href: string;
  title: string;
  /** "Part 2", or null for a task outside the exam's parts. */
  partLabel: string | null;
  /** dd.mm.yy */
  date: string;
  createdAt: string;
  durationMs: number;
  outcome: RowOutcome;
  /** A retry of an earlier attempt: whether it met the goal it was given ("Maqsadga erishildi" / "Hali yo’q"), once scored. */
  retry: { goal: "Maqsadga erishildi" | "Hali yo’q" | null } | null;
  /** A full mock exam is one row ("Mock exam · B2 · 11.11.26", its `title`), opening the mock result. Null for an attempt. */
  /**
   * `level` is the estimate ("B2") when there is one, else null; `pending` is what stands in its place ("Baholanmoqda…", "Not
   * finished", "Davom etmoqda", "Taxminiy baho hali tayyor emas"). Exactly one of the two is set. They fill the result column.
   */
  mock: { status: MockStatus; caption: string; level: string | null; pending: string | null } | null;
}

export interface FilterOption {
  id: HistoryFilter;
  label: string;
  /** How many rows this chip shows ("All 7", "Part 2 · 5"), so a chip reads as a filter and not as a label. */
  count: number;
  href: string;
  active: boolean;
}

export interface ChartPoint {
  id: string;
  date: string;
  band: number;
  label: string;
}

export interface BandChart {
  part: ExamPartId;
  partLabel: string;
  bandMax: number;
  targetBand: number;
  /** Oldest first: the latest CHART_MAX_POINTS scored attempts. */
  points: ChartPoint[];
  /** Older scored attempts left off the chart (so it stays readable on a phone). */
  olderHidden: number;
}

export interface HistoryView {
  /** All of the student's attempts (before the filter). 0 = the empty state. */
  total: number;
  filter: HistoryFilter;
  /** "Hammasi" and each part the student has tried, in exam order. */
  filters: FilterOption[];
  /** Attempts that match the filter. */
  matching: number;
  rows: HistoryRow[];
  /** Link that shows the next PAGE_SIZE rows, or null when every matching row is shown. */
  moreHref: string | null;
  /** Band over time for the selected part (or the latest attempt's part under "Hammasi"); null below CHART_MIN_POINTS. */
  chart: BandChart | null;
}

/** `?part=mock` shows the mock exams only. */
const MOCKS_PARAM = "mock";

/** Reads `?part=` and `?show=` (untrusted query values). */
export function parseHistoryQuery(query: Record<string, string | string[] | undefined>): { filter: HistoryFilter; show: number } {
  const part = typeof query.part === "string" ? query.part : undefined;
  const requested = typeof query.show === "string" ? Number.parseInt(query.show, 10) : NaN;
  const show = Number.isFinite(requested) && requested > PAGE_SIZE ? Math.ceil(requested / PAGE_SIZE) * PAGE_SIZE : PAGE_SIZE;
  return { filter: part === MOCKS_PARAM ? "mocks" : isExamPartId(part) ? part : "all", show: Math.min(show, 10_000) };
}

export function historyHref(filter: HistoryFilter, show = PAGE_SIZE): string {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("part", filter === "mocks" ? MOCKS_PARAM : filter);
  if (show > PAGE_SIZE) params.set("show", String(show));
  const query = params.toString();
  return query ? `/history?${query}` : "/history";
}

export function buildHistoryView(
  attempts: readonly HistoryAttempt[],
  options: { filter: HistoryFilter; show: number },
  mocks: readonly HistoryMock[] = [],
): HistoryView {
  const tried = new Set(attempts.flatMap((a) => (a.part ? [a.part] : [])));
  // A part the student has not tried, or "Mock imtihonlar" with no mock (an old link, a typed URL), shows everything instead of an empty list.
  const wanted = options.filter;
  const filter: HistoryFilter = wanted === "all" ? "all" : wanted === "mocks" ? (mocks.length > 0 ? "mocks" : "all") : tried.has(wanted) ? wanted : "all";
  const looseCount = attempts.filter((a) => a.sessionId == null || !mocks.some((m) => m.id === a.sessionId)).length;
  const everything: FilterOption[] = [
    { id: "all", label: "Hammasi", count: looseCount + mocks.length, href: historyHref("all"), active: filter === "all" },
    ...(mocks.length > 0 ? [{ id: "mocks" as const, label: "Mock imtihonlar", count: mocks.length, href: historyHref("mocks"), active: filter === "mocks" }] : []),
    ...EXAM_PART_IDS.filter((p) => tried.has(p)).map((p) => ({
      id: p,
      label: examPartLabel(p),
      count: attempts.filter((a) => a.part === p).length,
      href: historyHref(p),
      active: filter === p,
    })),
  ];
  // Nothing to filter (everything is of one kind): no chips at all. A lone "All | Part 2" pair reads as a label saying
  // the page only holds Part 2, not as a choice.
  const filters: FilterOption[] = everything.length > 2 ? everything : [];

  // A mock's four parts are one row, so under "Hammasi" they are not listed again as loose attempts. A part's own filter lists
  // every attempt of that part, mock parts included (they are the student's progress in that part).
  const mockIds = new Set(mocks.map((m) => m.id));
  const isMockPart = (a: HistoryAttempt) => a.sessionId != null && mockIds.has(a.sessionId);
  const mockRows = mocks.map((m) => mockRow(m, attempts.filter((a) => a.sessionId === m.id)));
  const attemptRows = (list: readonly HistoryAttempt[]) => toHistoryRows(list, attempts);

  let matching: number;
  let rows: HistoryRow[];
  if (filter === "mocks") {
    matching = mockRows.length;
    rows = mockRows.slice(0, options.show);
  } else if (filter === "all") {
    const loose = attempts.filter((a) => !isMockPart(a));
    matching = loose.length + mockRows.length;
    // Both lists are newest first; merge them by time.
    rows = mergeRows(attemptRows(loose), mockRows).slice(0, options.show);
  } else {
    const ofPart = attempts.filter((a) => a.part === filter);
    matching = ofPart.length;
    const shown = ofPart.slice(0, options.show);
    // A part that was played inside a mock says so, so the same part never looks like two kinds of practice.
    rows = attemptRows(shown).map((row, i) => (isMockPart(shown[i]) ? { ...row, partLabel: `${row.partLabel} · Mock imtihon` } : row));
  }
  const moreHref = matching > options.show ? historyHref(filter, options.show + PAGE_SIZE) : null;

  const chartPart = filter !== "all" && filter !== "mocks" ? filter : (attempts.find((a) => a.part)?.part ?? null);
  return {
    total: attempts.length + mocks.length,
    filter,
    filters,
    matching,
    rows,
    moreHref,
    chart: chartPart ? bandChart(attempts, chartPart) : null,
  };
}

const newestFirstRows = (x: HistoryRow, y: HistoryRow) => (x.createdAt < y.createdAt ? 1 : x.createdAt > y.createdAt ? -1 : 0);
/** Attempt rows and mock rows in one list, newest first. */
const mergeRows = (attemptRows: HistoryRow[], mockRows: HistoryRow[]) => [...attemptRows, ...mockRows].sort(newestFirstRows);

/**
 * The dashboard's "Oxirgi urinishlar": the latest `count` rows, a mock as ONE row ("Mock exam · B2 · 12.11.26", opening the mock
 * result) instead of its loose parts, exactly as History's "Hammasi" lists them. `attempts` is newest first, as `listAttemptHistory` returns.
 */
export function recentRows(attempts: readonly HistoryAttempt[], mocks: readonly HistoryMock[], count: number): HistoryRow[] {
  const mockIds = new Set(mocks.map((m) => m.id));
  const loose = attempts.filter((a) => !(a.sessionId != null && mockIds.has(a.sessionId)));
  const mockRows = mocks.map((m) => mockRow(m, attempts.filter((a) => a.sessionId === m.id)));
  return mergeRows(toHistoryRows(loose, attempts), mockRows).slice(0, count);
}

/** The part bands of a mock, read from its own attempts (a part that is not scored has none: too short, failed, still scoring, not done). */
export function mockBands(parts: readonly HistoryAttempt[]): PartBands {
  const bands: PartBands = {};
  for (const a of parts) {
    if (a.part && bands[a.part] == null) bands[a.part] = scoredBand(a)?.band ?? null;
  }
  return bands;
}

/**
 * One mock as one row: "Mock exam · B2 · 11.11.26". Not finished mocks say "Tugallanmagan" and name the parts they have; a mock
 * with a part still being scored says "Baholanmoqda…"; a mock whose estimate cannot be given says "Taxminiy baho hali tayyor emas". Never a
 * score, never Passed / Failed.
 */
export function mockRow(mock: HistoryMock, parts: readonly HistoryAttempt[]): HistoryRow {
  const date = formatDate(mock.createdAt);
  const estimate = estimateMockSpeaking(mockBands(parts));
  const scoring = parts.some((a) => outcomeOf(a).kind === "scoring");
  const done = EXAM_PART_IDS.filter((p) => parts.some((a) => a.part === p));
  const level = mock.status === "finished" && estimate.kind === "ready" ? estimate.level : null;
  const state =
    mock.status === "not_finished"
      ? "Tugallanmagan"
      : mock.status === "in_progress"
        ? "Davom etmoqda"
        : level ?? (scoring ? "Baholanmoqda…" : "Taxminiy baho hali tayyor emas");
  const base =
    mock.status === "finished"
      ? "Faqat speaking · 4 qism"
      : done.length > 0
        ? `Tugatilgan: ${done.map(examPartLabel).join(", ")}`
        : "Hech bir qism tugallanmagan";
  // "Sinfda" (taken on a teacher's exam laptop) or "Uyda". A mock whose source does not say (`classMockId` absent) says neither.
  const caption = mock.classMockId === undefined ? base : `${base} · ${placeLabel(placeOfMock(mock.classMockId))}`;
  return {
    id: mock.id,
    href: `/practice/mock/${encodeURIComponent(mock.id)}`,
    title: `Mock imtihon · ${state} · ${date}`,
    partLabel: null,
    date,
    createdAt: mock.createdAt,
    durationMs: 0,
    outcome: { kind: "not_scored" },
    retry: null,
    mock: { status: mock.status, caption, level, pending: level ? null : state },
  };
}

/** Rows for some of the attempts. `all` = every attempt of the student, to find the attempt a retry came from. */
export function toHistoryRows(attempts: readonly HistoryAttempt[], all: readonly HistoryAttempt[] = attempts): HistoryRow[] {
  const byId = new Map(all.map((a) => [a.id, a]));
  return attempts.map((a) => {
    const previous = a.previousAttemptId ? byId.get(a.previousAttemptId) : undefined;
    return {
      id: a.id,
      href: `/result/${a.id}`,
      title: a.title,
      partLabel: a.part ? examPartLabel(a.part) : null,
      date: formatDate(a.createdAt),
      createdAt: a.createdAt,
      durationMs: a.recordingDurationMs,
      outcome: outcomeOf(a),
      retry: a.previousAttemptId ? { goal: goalOf(previous, a) } : null,
      mock: null,
    };
  });
}

function outcomeOf(a: HistoryAttempt): RowOutcome {
  if (a.status !== "completed" && a.status !== "failed" && !a.isStalled) return { kind: "scoring" };
  const scoring = scoredBand(a);
  return scoring ? { kind: "scored", level: levelOfBand(scoring.label), band: scoring.band, bandLabel: scoring.label } : { kind: "not_scored" };
}

/** The band of a scored attempt. "Baholash uchun juda qisqa" is band 0 but not a rating, so it is not scored (as on the result page). */
export function scoredBand(a: HistoryAttempt) {
  if (a.status !== "completed" || !a.result) return null;
  return a.result.scoring.zero_reason === "too_short" ? null : a.result.scoring;
}

function goalOf(previous: HistoryAttempt | undefined, current: HistoryAttempt): "Maqsadga erishildi" | "Hali yo’q" | null {
  if (!previous?.result || !scoredBand(current)) return null;
  const goal = goalOutcomeOf(previous.result, current.result!);
  return goal ? GOAL_LABEL[goal] : null;
}

/**
 * The CEFR level a band stands for, from the band's own label: "Higher B1" → "B1", "Lower B2" → "B2"; "Above B2" and
 * "Below B1" stay as they are. So a list shows the level as its main value and the band beside it.
 */
export function levelOfBand(label: string): string {
  return label.replace(/^(Lower|Higher)\s+/, "");
}

function bandChart(attempts: readonly HistoryAttempt[], part: ExamPartId): BandChart | null {
  const scored = attempts.filter((a) => a.part === part && scoredBand(a)).reverse(); // oldest first
  if (scored.length < CHART_MIN_POINTS) return null;
  const latest = scored[scored.length - 1].result!.scoring;
  const shown = scored.slice(-CHART_MAX_POINTS);
  return {
    part,
    partLabel: examPartLabel(part),
    bandMax: latest.band_max,
    targetBand: latest.target_band,
    olderHidden: scored.length - shown.length,
    points: shown.map((a) => ({ id: a.id, date: formatDate(a.createdAt), band: a.result!.scoring.band, label: a.result!.scoring.label })),
  };
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit", year: "2-digit" });

/** "04.11.26", as on the dashboard. */
export function formatDate(iso: string): string {
  const parts = Object.fromEntries(DATE_FORMAT.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${parts.day}.${parts.month}.${parts.year}`;
}
