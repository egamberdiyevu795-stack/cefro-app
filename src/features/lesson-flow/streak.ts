/*
 * The day streak on the day's end (Umid, 29 Dec: "make it like Duolingo"): how many days in a row, ending today, the student
 * finished at least one lesson, and the row of days Duolingo shows under it (today and the next four). Local dates of the
 * device. Pure: the clock comes in.
 */

const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

/** Days in a row ending today with a finished lesson (0 when today has none). */
export function streakDays(done: Readonly<Record<string, number>>, now: number): number {
  const days = new Set(Object.values(done).filter((t) => Number.isFinite(t) && t > 0).map(dayKey));
  let n = 0;
  const d = new Date(now);
  while (days.has(dayKey(d.getTime()))) {
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Uzbek short weekday names, Sunday first (Date.getDay order). */
const WEEKDAY = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"] as const;

/** Today and the next four days: their short names; today is the one done. */
export function streakWeek(now: number): Array<{ label: string; today: boolean }> {
  const d = new Date(now);
  return Array.from({ length: 5 }, (_, i) => {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    return { label: WEEKDAY[day.getDay()], today: i === 0 };
  });
}
