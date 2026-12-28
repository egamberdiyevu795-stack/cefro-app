import { PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP, type MapLesson } from "@/content/lesson-flow/map";
import { DAY_PLAN, PLAN_PART_ORDER, type PlanDay } from "@/content/lesson-flow/day-plan";
import { UNKNOWN_START_PART, type StartPart } from "@/content/lesson-flow/speaking-intro";
import type { ExamPartId } from "@/domain/speaking/exam-part";

/*
 * The daily plan (Umid, 27 Dec), pure: from the student's finished lessons (with when), where unfinished ones were left,
 * and the part they chose, work out each part's days, today's day, the week strip and the streak. A day is done when all
 * its lessons are done. Days are counted in Tashkent time (UTC+5, no daylight saving), the students' own clock.
 */

export type DayState = "done" | "today" | "next";

export interface DayView {
  part: ExamPartId;
  /** 1-based within the part. */
  n: number;
  title: string;
  steps: readonly string[];
  /** The day's lessons with their map entries (title, minutes). */
  lessons: readonly MapLesson[];
  minutes: number;
  doneLessons: number;
  state: DayState;
  /** The lesson to open: the first unfinished one (a lesson left halfway reopens where it was left), else the first. */
  href: string;
  /** A lesson of this day was left halfway. */
  started: boolean;
}

export interface PartPlan {
  part: ExamPartId;
  days: DayView[];
  doneDays: number;
  /** The part's first day that is not done; null when every day is done. */
  current: DayView | null;
}

/** Each part's colour on its cards (Darslar and Home): the design system's own soft fills (lime, blue, purple, green). */
export const PART_TONE: Record<ExamPartId, string> = {
  "1.1": "bg-lime text-on-lime",
  "1.2": "bg-accent-soft text-fg",
  "2": "bg-detail-soft text-fg",
  "3": "bg-good text-fg",
};

export const PART_MAPS: Record<ExamPartId, readonly MapLesson[]> = { "1.1": PART11_MAP, "1.2": PART12_MAP, "2": PART2_MAP, "3": PART3_MAP };

export const TOTAL_DAYS = PLAN_PART_ORDER.reduce((sum, part) => sum + DAY_PLAN[part].length, 0);

const DAY_MS = 86_400_000;
const TASHKENT_MS = 5 * 60 * 60 * 1000;
/** Days since 1970 in Tashkent. */
export const tashkentDayNumber = (ms: number): number => Math.floor((ms + TASHKENT_MS) / DAY_MS);

export interface PlanInput {
  done: Readonly<Record<string, number>>;
  resumeAt?: Readonly<Record<string, number>>;
}

function dayView(part: ExamPartId, day: PlanDay, index: number, input: PlanInput, firstOpen: number): DayView {
  const map = PART_MAPS[part];
  const lessons = day.steps.map((step) => map.find((l) => l.step === step)).filter((l): l is MapLesson => Boolean(l));
  const doneLessons = day.steps.filter((s) => input.done[s]).length;
  const allDone = doneLessons === day.steps.length;
  const next = day.steps.find((s) => !input.done[s]) ?? day.steps[0];
  return {
    part,
    n: index + 1,
    title: day.title,
    steps: day.steps,
    lessons,
    // A lesson without a roadmap time (a final test) counts 5 minutes.
    minutes: lessons.reduce((sum, l) => sum + (l.minutes ?? 5), 0),
    doneLessons,
    state: allDone ? "done" : index === firstOpen ? "today" : "next",
    href: `/learn/${next}`,
    started: day.steps.some((s) => !input.done[s] && input.resumeAt?.[s]),
  };
}

/**
 * A part's lesson 0 (its welcome) is shown once and skipped for a student already past it (home-lesson.ts does the same),
 * so for the plan it counts as done once a later lesson of the part is finished or started.
 */
function withSkippedWelcome(part: ExamPartId, input: PlanInput): PlanInput {
  const map = PART_MAPS[part];
  const welcome = map[0]?.step;
  if (!welcome || input.done[welcome]) return input;
  const later = map.slice(1).map((l) => input.done[l.step] ?? input.resumeAt?.[l.step]).filter((t): t is number => Boolean(t));
  if (later.length === 0) return input;
  return { ...input, done: { ...input.done, [welcome]: Math.min(...later) } };
}

export function partPlan(part: ExamPartId, raw: PlanInput): PartPlan {
  const input = withSkippedWelcome(part, raw);
  const days = DAY_PLAN[part];
  const firstOpen = days.findIndex((d) => d.steps.some((s) => !input.done[s]));
  const views = days.map((d, i) => dayView(part, d, i, input, firstOpen));
  return { part, days: views, doneDays: views.filter((d) => d.state === "done").length, current: firstOpen >= 0 ? views[firstOpen] : null };
}

/**
 * The part the plan follows, as Home's lesson card picks it (home-lesson.ts): the student's choice; "unknown" ("I don't know
 * where to start"): the default start, Part 1.1 (Umid, 28 Dec; was 1.2); no choice: the part last worked on, else the default.
 */
export const DEFAULT_PART: ExamPartId = UNKNOWN_START_PART;

export function chosenPart(start: StartPart | undefined, input: PlanInput): ExamPartId {
  if (start === "unknown") return DEFAULT_PART;
  if (start) return start;
  const times = { ...input.done, ...(input.resumeAt ?? {}) };
  let best: [ExamPartId, number] | null = null;
  for (const part of PLAN_PART_ORDER) {
    for (const step of DAY_PLAN[part].flatMap((d) => d.steps)) {
      const at = times[step];
      if (at && (!best || at > best[1])) best = [part, at];
    }
  }
  return best ? best[0] : DEFAULT_PART;
}

/** The parts in card order, the chosen part first and the rest as they come. */
export function partsInOrder(first: ExamPartId): ExamPartId[] {
  return [first, ...PLAN_PART_ORDER.filter((p) => p !== first)];
}

export interface TodayView {
  part: ExamPartId;
  /**
   * "today": a day to do now. "done-today": the chosen part's last finished day was finished today, so today is done and
   * `day` is tomorrow's. "all-done": every day of the chosen part is done (`day` is null).
   */
  kind: "today" | "done-today" | "all-done";
  day: DayView | null;
  /** 1-based across all 13 days: done days + 1 (capped at the total). */
  dayNumber: number;
  doneDays: number;
}

/** Days done across every part. */
export function doneDaysTotal(input: PlanInput): number {
  return PLAN_PART_ORDER.reduce((sum, part) => sum + partPlan(part, input).doneDays, 0);
}

/** When a day was finished: the time its last lesson was first finished. */
export const dayFinishedAt = (day: DayView, done: Readonly<Record<string, number>>): number => Math.max(...day.steps.map((s) => done[s] ?? 0));

export function todayView(start: StartPart | undefined, input: PlanInput, now: number): TodayView {
  const part = chosenPart(start, input);
  const plan = partPlan(part, input);
  const doneDays = doneDaysTotal(input);
  const dayNumber = Math.min(TOTAL_DAYS, doneDays + 1);
  if (!plan.current) return { part, kind: "all-done", day: null, dayNumber: TOTAL_DAYS, doneDays };
  const today = tashkentDayNumber(now);
  const previous = plan.current.n > 1 ? plan.days[plan.current.n - 2] : null;
  // Today's day was already finished (and the next one not yet started): today is done, the card shows tomorrow.
  const finishedToday = previous && tashkentDayNumber(dayFinishedAt(previous, input.done)) === today && plan.current.doneLessons === 0 && !plan.current.started;
  return { part, kind: finishedToday ? "done-today" : "today", day: plan.current, dayNumber: finishedToday ? Math.max(1, dayNumber - 1) : dayNumber, doneDays };
}

export interface WeekDay {
  /** "Du" … "Ya". */
  label: string;
  /** Day of the month. */
  date: number;
  active: boolean;
  today: boolean;
  future: boolean;
}

const WEEK_LABELS = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];

/** Monday to Sunday of the current Tashkent week; a day is active when a lesson was finished on it. */
export function weekStrip(done: Readonly<Record<string, number>>, now: number): WeekDay[] {
  const today = tashkentDayNumber(now);
  // 1 Jan 1970 was a Thursday: Monday-based weekday 3.
  const monday = today - ((today + 3) % 7);
  const active = new Set(Object.values(done).map(tashkentDayNumber));
  return WEEK_LABELS.map((label, i) => {
    const d = monday + i;
    return { label, date: new Date(d * DAY_MS).getUTCDate(), active: active.has(d), today: d === today, future: d > today };
  });
}

/** Days in a row with a finished lesson, ending today (or yesterday, when today has none yet). */
export function streak(done: Readonly<Record<string, number>>, now: number): number {
  const active = new Set(Object.values(done).map(tashkentDayNumber));
  let d = tashkentDayNumber(now);
  if (!active.has(d)) d -= 1;
  let n = 0;
  while (active.has(d)) {
    n += 1;
    d -= 1;
  }
  return n;
}

/** The day a lesson belongs to. */
export function dayOfStep(step: string): { part: ExamPartId; index: number; day: PlanDay } | null {
  for (const part of PLAN_PART_ORDER) {
    const index = DAY_PLAN[part].findIndex((d) => d.steps.includes(step));
    if (index >= 0) return { part, index, day: DAY_PLAN[part][index] };
  }
  return null;
}

export interface DayEndView {
  part: ExamPartId;
  day: DayView;
  /** This lesson finished the day. */
  finished: boolean;
  /** The next lesson of the same day (when not finished). */
  nextHref: string | null;
  /** The part's next day (when finished and there is one). */
  tomorrow: DayView | null;
}

/** At the end of a lesson: how far the lesson's day is (this lesson counts as done even before it is stored). */
export function dayEndView(step: string, done: Readonly<Record<string, number>>, now: number): DayEndView | null {
  const found = dayOfStep(step);
  if (!found) return null;
  const withThis = { ...done, [step]: done[step] ?? now };
  const plan = partPlan(found.part, { done: withThis });
  const day = plan.days[found.index];
  const finished = day.state === "done";
  const nextStep = day.steps.find((s) => !withThis[s]);
  return {
    part: found.part,
    day,
    finished,
    nextHref: !finished && nextStep ? `/learn/${nextStep}` : null,
    tomorrow: finished ? (plan.days.slice(found.index + 1).find((d) => d.state !== "done") ?? null) : null,
  };
}

/**
 * Demo mode with `reja=1` (a link to show the daily plan to someone): a student who did the introduction two days ago
 * and Part 1.2's first day yesterday, so Home's card and Darslar show day 2.
 */
export function demoDayPlanProgress(now: number): { done: Record<string, number>; resume: Record<string, never>; start: { part: "1.2"; at: number }; plan: { points: string; at: number } } {
  const yesterday = now - DAY_MS;
  return {
    done: { "speaking-intro": now - 2 * DAY_MS, "part-1-2-lesson-0": yesterday, "part-1-2-lesson-1": yesterday, "part-1-2-lesson-2": yesterday },
    resume: {},
    start: { part: "1.2", at: now - 2 * DAY_MS },
    plan: { points: "5-4-3-3", at: now - 2 * DAY_MS },
  };
}
