/**
 * The mock result page's view model (docs/v1-plan.md, step 4): turns a mock's four parts (`MockResultSource`) into what the
 * page shows. Pure and browser-safe. The page renders only this.
 *
 * Top: the speaking-only estimate ("CEFRO: B2"), and "Your teacher: B2" beside it when a teacher has rated the parts the
 * rule needs. Then one row per part, then the biggest fix across the mock. Never a 0–75 or 0–30 score, never Passed / Failed,
 * never "certificate level" (docs/official-scale.md, section 5). A 0-75 speaking score appears only here, on the full mock, and
 * only when all four parts have a mark (`estimateMockSpeaking`); it is always labelled an estimate by the line under it.
 */
import { placeLabel } from "@/domain/teacher/exam-laptop";
import { examPartLabel, type ExamPartId } from "@/domain/speaking/exam-part";
import type { MockStatus } from "@/domain/speaking/full-mock";
import {
  ESTIMATE_NOT_READY,
  SPEAKING_ONLY_LINE,
  type EstimatedLevel,
  type PartBands,
} from "@/domain/speaking/mock-level";
import { reachOf, studentRank } from "@/domain/speaking/potential";
import { estimateMockSpeaking } from "@/domain/speaking/mock-score";
import { levelOfSpeaking75, rawToSpeaking75, type ScoreLevel } from "@/domain/speaking/speaking-score";
import { PART_NAMES } from "@/features/dashboard/progress";
import { formatDate, levelOfBand } from "@/features/history/view-model";
import { lessonLine, type LessonPick } from "@/features/explain/lesson-rule";
import { buildPlan, type Plan } from "@/features/explain/plan";
import { EXPLAIN_COPY } from "@/features/explain/copy";
import type { SayLine } from "@/features/explain/level-up";
import { QUICK_WIN_UI } from "@/features/explain/quick-win-copy";
import { pickMockQuickWin, type QuickWin } from "@/features/explain/quick-wins";
import { DEFAULT_PLAN, PLAN_PARTS, parsePlan, scoreOfPlan, type PlanPoints } from "@/domain/speaking/score-plan";
import { mockTeacherReportOf, sayOf, teacherReportOf, type TeacherReport } from "@/features/explain/teacher-report";
import { MOCK_PLAN_COPY } from "./plan-copy";
import type { ShortcutView } from "@/features/shortcuts";
import type { MockPartSource, MockResultSource, NotScoredReason, PartFix } from "./part-source";

/** A level shown next to a name: "CEFRO: B2", "Your teacher: B2". `value` is null while it cannot be given. */
export interface LevelTile {
  /** "CEFRO" or "Ustozingiz". */
  name: string;
  value: EstimatedLevel | null;
  /** The official 0-75 speaking score for the tile ("Speaking: 58 / 75"); null when it cannot be computed (full mock only). */
  score: number | null;
}

export type Headline =
  | { kind: "level"; level: EstimatedLevel }
  /** The estimate cannot be given yet: the title says so, `reason` says which parts are the reason. */
  | { kind: "not_ready"; title: string; reason: string };

export interface MockRowView {
  part: ExamPartId;
  partLabel: string;
  name: string;
  taskTitle: string | null;
  state: MockPartSource["state"];
  /** The app's level for the part ("B1") with its band ("Band 2 · Higher B1"); null unless scored. */
  cefro: { level: string; bandText: string } | null;
  /** The points of a scored part, and the points the plan asks for. */
  points: { band: number; max: number } | null;
  goal: number;
  /** "Your teacher: B2" for this part; null when no teacher has rated it. */
  teacherLevel: string | null;
  /** What stands in place of a band: "Scoring Part 2…", "AI bahosi hali tayyor emas", "Bajarilmagan" … Null when scored. */
  status: string | null;
  detailHref: string | null;
  /** How many quick wins the part has (docs/quick-wins.md); null when the part has no explanation (not scored). */
  quickWinCount: number | null;
}

/** The mock's one quick win: the biggest point gain from any part, with the part it comes from. */
export interface MockQuickWinCard {
  part: ExamPartId;
  partLabel: string;
  quickWin: QuickWin;
}

/** The mock's one lesson: for the part furthest below its target band, by the lesson rule. */
export interface MockLessonCard {
  part: ExamPartId;
  partLabel: string;
  lesson: LessonPick;
  /** The approved line for the case that picked it ("lessonFull" …), with the part's name filled in. */
  line: string;
}

/** The two things the full mock shows, chosen separately (docs/quick-wins.md, "Full mock page"). */
export interface MockQuickWinsView {
  /** The advised points need no better English: a gross mistake, or a part still open at the student's level. */
  easy: boolean;
  /** The points the student's level allows in the advised part (easiestPart); null when it was not chosen that way. */
  reach: number | null;
  /** The teacher report (task C): the main problem open, each other part's main problem collapsed. */
  report: TeacherReport | null;
  quickWin: MockQuickWinCard | null;
  /** The quick wins of all parts besides the one shown ("Qolgan qismlarda … yana n ta jihat bor"); 0 hides the line. */
  moreCount: number;
  moreText: string | null;
  lesson: MockLessonCard | null;
}

/** The one part to raise next, for the advice card (Umid's drawing 6). */
export interface MockAdvice {
  part: ExamPartId;
  partLabel: string;
  /** Points this step brings. */
  points: number;
  /** The speaking score with those points; `level` only when it is a new one. Null when a part has no score. */
  result: { score: number; level: ScoreLevel | null } | null;
  /** The points need no better English ("Eng oson ball"). */
  easy: boolean;
  /** The points the student's own level allows in this part; null when no part is open at their level. */
  reach: number | null;
  report: TeacherReport;
  say: readonly SayLine[];
  detailHref: string | null;
  retryHref: string | null;
}

export interface FixView {
  partLabel: string;
  fix: PartFix;
  retryHref: string | null;
  lesson: { href: string; title: string } | null;
  /** The weakest part's shortcuts by weakness (at most two), each opening its practice sheet over this result. */
  shortcuts: ShortcutView[];
}

export interface MockResultView {
  id: string;
  status: MockStatus;
  /** "Mock exam · 11.11.26" */
  title: string;
  date: string;
  /** "Tugallanmagan" for a mock closed after 24 hours; null otherwise. */
  notFinishedNote: string | null;
  /** "Sinfda" (on a teacher's exam laptop) or "Uyda"; null when the source does not say (the demo mock). */
  placeText: string | null;
  headline: Headline;
  /** The student's own plan, or (`own: false`) the recommended B2 one. */
  goal: { own: boolean; score: number };
  /** All four parts scored: the points, their 0-75 score, and one line on how far the goal is. */
  total: { raw: number; score: number; level: EstimatedLevel; headline: string | null } | null;
  /** Null while a part is still being scored, or with nothing to advise. */
  advice: MockAdvice | null;
  /** The CEFRO level, and the teacher's when there is one: side by side, never instead of each other. */
  levels: LevelTile[];
  /** The line under the level: exactly docs/official-scale.md section 5. */
  line: typeof SPEAKING_ONLY_LINE;
  rows: MockRowView[];
  /** "Sizning rejangiz": null until every part is done being scored, and when no part has an explanation (then the generic fix shows). */
  plan: Plan | null;
  /** One quick win and one lesson (QUICK_WINS); null until every part is done being scored, and when no part has an explanation. */
  quickWins: MockQuickWinsView | null;
  /** The weakest part's fix; null while any part is still scoring, or when no part was scored. */
  fix: FixView | null;
  /** The fix cannot be shown yet because a part is still being scored. */
  fixWaiting: boolean;
  /** True while any part is still being scored: the page keeps checking. */
  scoring: boolean;
}

/** The band a part gives the rule: its band when scored, else null (not done, still scoring, failed, too short to rate). */
export function bandsOf(parts: readonly MockPartSource[]): PartBands {
  const bands: PartBands = {};
  for (const p of parts) bands[p.part] = p.state === "scored" && p.band ? p.band.band : null;
  return bands;
}

const REASON_TEXT: Record<NotScoredReason, string> = {
  too_short: "Baholash uchun juda qisqa",
  no_speech: "Nutq topilmadi",
  ai_pending: "AI bahosi hali tayyor emas",
  failed: "Baholanmagan",
};

function statusOf(p: MockPartSource): string | null {
  switch (p.state) {
    case "scored":
      return null;
    case "scoring":
      return `${examPartLabel(p.part)} baholanmoqda…`;
    case "not_done":
      return "Bajarilmagan";
    case "not_scored":
      return REASON_TEXT[p.reason ?? "failed"];
  }
}

const MISSING_TEXT: Record<NotScoredReason, string> = {
  too_short: "baholash uchun juda qisqa",
  no_speech: "baholanadigan nutq yo’q",
  ai_pending: "hali AI bahosi yo’q",
  failed: "baholab bo’lmadi",
};

/** "Part 2 is still being scored · Part 3 has no AI score yet." Names every part the estimate is waiting for, and why. */
function missingReason(parts: readonly MockPartSource[], missing: readonly ExamPartId[]): string {
  const bits = missing.map((id) => {
    const p = parts.find((x) => x.part === id);
    const why = !p || p.state === "not_done" ? "bajarilmagan" : p.state === "scoring" ? "hali baholanmoqda" : MISSING_TEXT[p.reason ?? "failed"];
    return `${examPartLabel(id)}: ${why}`;
  });
  return `${bits.join(" · ")}.`;
}

/** The weakest scored part: the one furthest below its own target band. A tie goes to the earlier part. */
export function weakestPart(parts: readonly MockPartSource[]): MockPartSource | null {
  let best: MockPartSource | null = null;
  for (const p of parts) {
    if (!p.fix) continue;
    if (!best || p.fix.gap > best.fix!.gap) best = p;
  }
  return best;
}

/**
 * The teacher's level for the mock: the level they gave the whole mock when they did (docs/v1-plan.md, step 6), else the same
 * rule applied to the teacher's own part bands, and only when the teacher rated every part the rule needs; otherwise null
 * (nothing shown).
 */
export function teacherEstimate(parts: readonly MockPartSource[], whole: EstimatedLevel | null = null): { level: EstimatedLevel; score: number | null } | null {
  // A level the teacher gave the whole mock has no 0-75 score: it is their level, not a sum of marks.
  if (whole) return { level: whole, score: null };
  const bands: PartBands = {};
  for (const p of parts) bands[p.part] = p.teacher ? p.teacher.band : null;
  const estimate = estimateMockSpeaking(bands);
  return estimate.kind === "ready" ? { level: estimate.level, score: estimate.score } : null;
}

/** The part furthest below its target band that has an explanation; a tie goes to the earlier part. */
function furthestBelowTarget(parts: readonly MockPartSource[]): MockPartSource | null {
  let best: MockPartSource | null = null;
  let bestGap = 0;
  for (const p of parts) {
    const a = p.explanation?.analysis;
    if (!a || a.meetsTarget) continue;
    const gap = a.target - a.band;
    if (gap > bestGap) {
      best = p;
      bestGap = gap;
    }
  }
  return best;
}

/** The points a plan asks for in one part. */
const goalOf = (plan: PlanPoints, part: ExamPartId): number => plan[PLAN_PARTS.findIndex((x) => x.part === part)];

/**
 * The part the mock's advice leads with when no quick win gains a point: the one furthest below the student's
 * score plan (their own, or the recommended 5-4-3-3), then any part that can still go up. A tie goes to the earlier part, which is easier to score in.
 * Only parts with something to advise. Null when every part is full or has nothing to say.
 */
export function partToRaise(parts: readonly MockPartSource[], plan: PlanPoints = DEFAULT_PLAN): ExamPartId | null {
  const open = parts.flatMap((p) => {
    if (!p.explanation || !teacherReportOf(p.explanation)) return [];
    const { band, bandMax } = p.explanation.analysis;
    const goal = goalOf(plan, p.part);
    return band < bandMax ? [{ part: p.part, gap: Math.max(0, goal - band) }] : [];
  });
  return open.reduce<(typeof open)[number] | null>((best, p) => (!best || p.gap > best.gap ? p : best), null)?.part ?? null;
}

/**
 * The easiest part with points still open at the student's own level (Umid, 29 Dec): in exam order, because the exam goes from
 * easy to hard. A B2 student with 3 in Part 1.1 fills Part 1.1 and 1.2 before raising Part 3. Null: every part is full for now.
 */
export function easiestPart(parts: readonly MockPartSource[]): { part: ExamPartId; reach: number } | null {
  const rank = studentRank(parts.map((p) => p.explanation?.analysis.facts.languageLevel));
  if (rank === null) return null;
  for (const p of parts) {
    const reach = reachOf(p.part, rank);
    if (p.explanation && p.explanation.analysis.band < reach && teacherReportOf(p.explanation)) return { part: p.part, reach };
  }
  return null;
}

/**
 * The part with a gross mistake (Umid, 29 Dec): a question skipped or answered off topic, one side of Part 3 missing, the
 * points read aloud. It comes before the easiest part, because it is fixed by a rule, not by better English. Only a mistake
 * that costs points now: a B1 student gets 2 in Part 2 with or without the third answer, so that one does not lead.
 * An answer scored 0 for what was (not) said comes first; then the biggest gain, a tie to the earlier part.
 */
export function grossMistake(parts: readonly MockPartSource[]): { part: ExamPartId; quickWin: QuickWin | null } | null {
  const open = parts.filter((p) => p.explanation && teacherReportOf(p.explanation));
  const zero = open.find((p) => p.explanation!.analysis.band === 0 && p.explanation!.analysis.binding.some((b) => b.kind !== "language"));
  if (zero) return { part: zero.part, quickWin: null };
  // The report opens with the part's first quick win, so that is the one that must be gross.
  const first = open.flatMap((p) => p.explanation!.quickWins.slice(0, 1).filter((q) => q.cap !== "language").map((q) => ({ part: p.part, quickWins: [q] })));
  const quickWin = pickMockQuickWin(first);
  return quickWin && { part: quickWin.part, quickWin };
}

/** What the student's level allows in the part with a gross mistake; null when that is less than the points promised for it. */
function reachBeyond(parts: readonly MockPartSource[], { part, quickWin }: { part: ExamPartId; quickWin: QuickWin | null }): number | null {
  const rank = studentRank(parts.map((p) => p.explanation?.analysis.facts.languageLevel));
  const band = parts.find((p) => p.part === part)?.explanation?.analysis.band ?? 0;
  if (rank === null) return null;
  const reach = reachOf(part, rank);
  return reach >= band + (quickWin?.gain || 1) ? reach : null;
}

/** `scorePlan`: the student's own plan as it is kept ("5-4-3-3"); none: the recommended one. */
export function mockQuickWinsOf(parts: readonly MockPartSource[], scorePlan?: string | null): MockQuickWinsView {
  const plan = parsePlan(scorePlan) ?? DEFAULT_PLAN;
  const bands = bandsOf(parts);
  const withQuickWins = parts.filter((p) => p.explanation).map((p) => ({ part: p.part, quickWins: p.explanation!.quickWins }));
  const gains = pickMockQuickWin(withQuickWins, (part) => goalOf(plan, part) - (bands[part] ?? 0));
  const gross = grossMistake(parts);
  const easy = gross ? null : easiestPart(parts);
  const mainPart = gross?.part ?? easy?.part ?? gains?.part ?? partToRaise(parts, plan);
  const picked = gross?.quickWin ?? (gains?.part === mainPart ? gains : null) ?? withQuickWins.find((p) => p.part === mainPart)?.quickWins[0] ?? null;
  const total = withQuickWins.reduce((n, p) => n + p.quickWins.length, 0);
  const moreCount = Math.max(0, total - (picked ? 1 : 0));
  const lessonPart = furthestBelowTarget(parts);
  const lesson = lessonPart?.explanation?.lessons[0] ?? null;
  const report = mockTeacherReportOf(parts.map((p) => ({ part: p.part, explanation: p.explanation ?? null })), mainPart, { partLabel: examPartLabel });
  return {
    report,
    easy: gross !== null || easy !== null,
    reach: easy?.reach ?? (gross ? reachBeyond(parts, gross) : null),
    quickWin: picked ? { part: picked.part, partLabel: examPartLabel(picked.part), quickWin: picked } : null,
    moreCount,
    moreText: moreCount > 0 ? QUICK_WIN_UI.more.replace("{n}", String(moreCount)) : null,
    lesson: lessonPart && lesson ? { part: lessonPart.part, partLabel: examPartLabel(lessonPart.part), lesson, line: lessonLine(lesson.kind, examPartLabel(lessonPart.part)) } : null,
  };
}

const LEVEL_ORDER: readonly EstimatedLevel[] = ["Below B1", "B1", "B2", "C1"];

/** How far the goal is, in one line: the next level while the goal's level is not reached, then the points still missing. */
function goalLine(raw: number, level: EstimatedLevel, plan: PlanPoints, own: boolean, next: Plan["next"]): string | null {
  const goal = scoreOfPlan(plan);
  const nextText = next ? EXPLAIN_COPY.plan.nextLevel(next.level, next.points) : null;
  if (raw >= goal.raw) return own ? MOCK_PLAN_COPY.reached : nextText;
  if (LEVEL_ORDER.indexOf(level) < LEVEL_ORDER.indexOf(goal.level)) return nextText;
  return own ? MOCK_PLAN_COPY.toGoal(goal.raw - raw) : MOCK_PLAN_COPY.toSpare(goal.raw - raw);
}

function adviceOf(parts: readonly MockPartSource[], quickWins: MockQuickWinsView | null, raw: number | null): MockAdvice | null {
  const report = quickWins?.report;
  if (!report) return null;
  const source = parts.find((p) => p.part === report.part);
  const win = quickWins.quickWin;
  const points = win && win.part === report.part && win.quickWin.gain > 0 ? win.quickWin.gain : 1;
  const score = raw === null ? null : rawToSpeaking75(raw + points);
  // The points are for answering all of them, so all of them are named (Part 1.2's questions are 4, 5 and 6 on screen).
  const shown = report.part === "1.2" ? 3 : 0;
  const skipped = win?.quickWin.id === "QW-2-MISSQ" ? (source?.explanation?.quickWins ?? []).flatMap((q) => (q.id === "QW-2-MISSQ" && q.question !== null ? [q.question + shown] : [])) : [];
  const level = score === null ? null : levelOfSpeaking75(score);
  return {
    part: report.part,
    partLabel: examPartLabel(report.part),
    points,
    result: score === null || level === null ? null : { score, level: level === levelOfSpeaking75(rawToSpeaking75(raw!)!) ? null : level },
    easy: quickWins.easy,
    reach: quickWins.reach,
    report: skipped.length > 1 ? { ...report, main: { ...report.main, problem: MOCK_PLAN_COPY.skipped(skipped) } } : report,
    say: sayOf(report),
    detailHref: source?.detailHref ?? null,
    retryHref: source?.fix?.retryHref ?? null,
  };
}

export function buildMockResultView(source: MockResultSource): MockResultView {
  const { parts } = source;
  const date = formatDate(source.createdAt);
  const estimate = estimateMockSpeaking(bandsOf(parts));
  const scoring = parts.some((p) => p.state === "scoring");
  const teacher = teacherEstimate(parts, source.teacherLevel ?? null);

  const headline: Headline =
    estimate.kind === "ready"
      ? { kind: "level", level: estimate.level }
      : { kind: "not_ready", title: ESTIMATE_NOT_READY, reason: missingReason(parts, estimate.missing) };

  const own = parsePlan(source.scorePlan);
  const goalPlan = own ?? DEFAULT_PLAN;
  const raw = estimate.kind === "ready" && estimate.score !== null ? parts.reduce((sum, p) => sum + (p.band?.band ?? 0), 0) : null;

  const weakest = scoring ? null : weakestPart(parts);
  const explained = parts.some((p) => p.explanation);
  const plan = scoring || !explained ? null : buildPlan(parts.map((p) => ({ part: p.part, explanation: p.explanation ?? null, detailHref: p.detailHref })), bandsOf(parts));

  const quickWins = scoring || !explained ? null : mockQuickWinsOf(parts, source.scorePlan);

  return {
    id: source.id,
    status: source.status,
    title: `Mock imtihon · ${date}`,
    date,
    placeText: source.place ? placeLabel(source.place) : null,
    notFinishedNote: source.status === "not_finished" ? "Tugallanmagan. Bu mock 24 soatdan uzoq davom etgani uchun yopildi. Tugatgan qismlaringiz natijasi saqlanadi." : null,
    headline,
    levels: [
      { name: "CEFRO", value: estimate.kind === "ready" ? estimate.level : null, score: estimate.kind === "ready" ? estimate.score : null },
      ...(teacher ? [{ name: "Ustozingiz", value: teacher.level, score: teacher.score }] : []),
    ],
    line: SPEAKING_ONLY_LINE,
    rows: parts.map((p) => ({
      part: p.part,
      partLabel: examPartLabel(p.part),
      name: PART_NAMES[p.part],
      taskTitle: p.taskTitle,
      state: p.state,
      cefro: p.band ? { level: levelOfBand(p.band.label), bandText: `Ball ${p.band.band} · ${p.band.label}` } : null,
      points: p.band ? { band: p.band.band, max: p.band.bandMax } : null,
      goal: goalOf(goalPlan, p.part),
      teacherLevel: p.teacher?.level ?? null,
      status: statusOf(p),
      detailHref: p.detailHref,
      quickWinCount: p.explanation ? p.explanation.quickWins.length : null,
    })),
    plan,
    quickWins,
    goal: { own: own !== null, score: scoreOfPlan(goalPlan).score },
    total: estimate.kind === "ready" && estimate.score !== null && raw !== null ? { raw, score: estimate.score, level: estimate.level, headline: goalLine(raw, estimate.level, goalPlan, own !== null, plan?.next ?? null) } : null,
    advice: adviceOf(parts, quickWins, raw),
    fix: weakest?.fix ? { partLabel: examPartLabel(weakest.part), fix: weakest.fix.view, retryHref: weakest.fix.retryHref, lesson: weakest.fix.lesson, shortcuts: weakest.fix.shortcuts } : null,
    fixWaiting: scoring,
    scoring,
  };
}
