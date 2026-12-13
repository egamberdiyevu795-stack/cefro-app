/**
 * "Bugungi maqsad: 3 ta dars" (owner, 13 Dec). PostHog, 9–12 Dec cohorts: students who finished 3–5 lessons came back the
 * next day 44% of the time, 6+ lessons 62%, while 0–2 lessons came back 12–14%. So a new student's first day aims at 3
 * finished lessons, and every day after that too. Counted on the device (localStorage), so a visitor with no account counts
 * as well; one lesson counts once a day, however often it is finished. Pure: the component (DailyGoal.tsx) does the storage.
 */
export const DAILY_GOAL = 3;
export const DAILY_GOAL_KEY = "cefro.dailyGoal.v1";

export interface GoalDay {
  /** The device's own date, YYYY-MM-DD: a day ends at the student's midnight. */
  date: string;
  /** The lessons (steps) finished that day, each once. */
  steps: string[];
}

export interface GoalProgress {
  day: GoalDay;
  count: number;
  /** This lesson made the goal: the celebration shows and `daily_goal_reached` is sent, once a day. */
  justReached: boolean;
}

export function localDate(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Reads what was stored; anything malformed counts as nothing yet. */
export function parseGoalDay(raw: string | null): GoalDay | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<GoalDay>;
    if (typeof value.date !== "string" || !Array.isArray(value.steps)) return null;
    return { date: value.date, steps: value.steps.filter((s): s is string => typeof s === "string").slice(0, 50) };
  } catch {
    return null;
  }
}

/** Count a finished lesson into today (a new day starts empty). */
export function recordLesson(stored: GoalDay | null, step: string, now = new Date()): GoalProgress {
  const date = localDate(now);
  const before = stored && stored.date === date ? stored.steps : [];
  if (before.includes(step)) return { day: { date, steps: before }, count: before.length, justReached: false };
  const steps = [...before, step];
  return { day: { date, steps }, count: steps.length, justReached: steps.length === DAILY_GOAL };
}
