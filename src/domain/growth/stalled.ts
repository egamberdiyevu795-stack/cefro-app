import type { LessonProgress } from "@/domain/lessons/progress";

/** The lessons a student can finish before any part lesson: the speaking intro and the old lessons intro. */
const BEFORE_PARTS = new Set(["speaking-intro", "intro"]);
const HOUR_MS = 60 * 60 * 1000;
/** A student who finished the intro less than this long ago may still be going on: not "stopped" yet. */
export const STALLED_AFTER_MS = 12 * HOUR_MS;

export interface StalledStudent {
  id: string;
  name: string | null;
  email: string | null;
  telegramId: string | null;
  telegramUsername: string | null;
  createdAt: string;
  /** When they finished the speaking intro (ISO). */
  introDoneAt: string;
  examDate: string | null;
}

/**
 * Admin → Students, "Stopped after the intro" (owner, 14 Dec: write to them in Telegram and ask why). A student is listed when
 * they finished the speaking intro at least 12 hours ago and no lesson after it. Newest first. Pure.
 */
export function stoppedAfterIntro(
  rows: readonly (Omit<StalledStudent, "introDoneAt"> & { progress: LessonProgress })[],
  now: Date,
): StalledStudent[] {
  const out: StalledStudent[] = [];
  for (const { progress, ...r } of rows) {
    const done = Object.keys(progress.done);
    const intro = progress.done["speaking-intro"];
    if (!intro || done.some((step) => !BEFORE_PARTS.has(step))) continue;
    if (now.getTime() - intro < STALLED_AFTER_MS) continue;
    out.push({ ...r, introDoneAt: new Date(intro).toISOString() });
  }
  return out.sort((a, b) => b.introDoneAt.localeCompare(a.introDoneAt));
}

/** Where the owner can write to the student: their @username, else the Telegram id link, else nothing (email only). */
export function telegramLink(s: Pick<StalledStudent, "telegramId" | "telegramUsername">): string | null {
  if (s.telegramUsername && /^[A-Za-z0-9_]{4,32}$/.test(s.telegramUsername)) return `https://t.me/${s.telegramUsername}`;
  if (s.telegramId && /^\d+$/.test(s.telegramId)) return `tg://user?id=${s.telegramId}`;
  return null;
}

const TASHKENT_OFFSET_MS = 5 * HOUR_MS;

/** The Tashkent calendar day (YYYY-MM-DD) of an ISO time. */
export function tashkentDayOf(iso: string): string {
  return new Date(new Date(iso).getTime() + TASHKENT_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Owner, 15 Dec: "Stopped after the intro" split by the day each student joined (Tashkent), like cohorts, so students
 * brought in today are seen apart from earlier ones. Newest day first; inside a day, newest first. Pure.
 */
export function groupByJoinDay(students: readonly StalledStudent[]): { day: string; students: StalledStudent[] }[] {
  const days = new Map<string, StalledStudent[]>();
  for (const s of students) {
    const day = tashkentDayOf(s.createdAt);
    days.set(day, [...(days.get(day) ?? []), s]);
  }
  return [...days.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, list]) => ({ day, students: list.sort((a, b) => b.introDoneAt.localeCompare(a.introDoneAt)) }));
}
