/**
 * Part 2 (23 Dec): the free AI score comes right after the answer is built (6-dars), before the bridge and the practice; the
 * steps keep their names, so no saved progress moves. Minutes: estimates until the shorter lessons are measured.
 *
 * The "Darslar" map: Part 2 lessons 0–8 in order (lesson 3 has two parts), with the names and times of lesson 0's
 * roadmap. Static content.
 */
export interface MapLesson {
  step: string;
  /** "3-dars" */
  label: string;
  /** "1-qism" for the two halves of lesson 3. */
  part?: string;
  title: string;
  /** Roadmap time, where the roadmap gives one. */
  minutes?: number;
}

export const PART2_MAP: readonly MapLesson[] = [
  { step: "part-2-lesson-0", label: "0-dars", title: "Part 2 va usul", minutes: 1 },
  { step: "part-2-lesson-1", label: "1-dars", title: "Uchta savol", minutes: 3 },
  { step: "part-2-lesson-2", label: "2-dars", title: "Javob boshi", minutes: 4 },
  { step: "part-2-lesson-3a", label: "3-dars", part: "1-qism", title: "Javob o’rtasi", minutes: 4 },
  { step: "part-2-lesson-3b", label: "3-dars", part: "2-qism", title: "Javob o’rtasi", minutes: 3 },
  { step: "part-2-lesson-4", label: "4-dars", title: "Javob oxiri", minutes: 4 },
  { step: "part-2-lesson-5", label: "5-dars", title: "3-savol formulasi", minutes: 3 },
  { step: "part-2-lesson-8", label: "6-dars", title: "Bepul AI tekshiruv", minutes: 4 }, // Approved by Umid, 27 Dec
  { step: "part-2-lesson-bridge", label: "7-dars", title: "Ko’prik topish", minutes: 8 },
  { step: "part-2-lesson-6", label: "8-dars", title: "Mashq", minutes: 8 },
  { step: "part-2-lesson-7", label: "9-dars", title: "Imtihon kuni qoidalari", minutes: 3 },
];

/** The Part 3 "Darslar" map: lessons 0–6 in order (lesson 2 has two parts), with the times of lesson 0's roadmap and the spec's status table. */
export const PART3_MAP: readonly MapLesson[] = [
  { step: "part-3-lesson-0", label: "0-dars", title: "Part 3 haqida", minutes: 1 },
  { step: "part-3-lesson-1", label: "1-dars", title: "Ikki sir", minutes: 3 },
  { step: "part-3-lesson-2a", label: "2-dars", part: "1-qism", title: "Skelet", minutes: 8 },
  { step: "part-3-lesson-2b", label: "2-dars", part: "2-qism", title: "Skelet", minutes: 11 },
  { step: "part-3-lesson-3", label: "3-dars", title: "Fikrni kengaytirish", minutes: 6 },
  { step: "part-3-lesson-4", label: "4-dars", title: "To’liq javob", minutes: 7 },
  { step: "part-3-lesson-5", label: "5-dars", title: "Imtihon kuni qoidalari", minutes: 2 },
  { step: "part-3-lesson-6", label: "6-dars", title: "Mashq va yakuniy sinov", minutes: 15 },
];

/** The Part 1.1 "Darslar" map: lessons 0–7 in order (lesson 4 has two parts). */
export const PART11_MAP: readonly MapLesson[] = [
  { step: "part-1-1-lesson-0", label: "0-dars", title: "Part 1.1 haqida", minutes: 1 },
  { step: "part-1-1-lesson-1", label: "1-dars", title: "Ikki sir", minutes: 3 },
  { step: "part-1-1-lesson-2", label: "2-dars", title: "Javob formulasi", minutes: 6 },
  // v2 (Umid, 28 Dec): the free AI test right after the formula (its step keeps its old name, so progress stays).
  { step: "part-1-1-lesson-7", label: "3-dars", title: "Bepul AI sinov" },
  { step: "part-1-1-lesson-3", label: "4-dars", title: "5 ta kuchli tuzilma", minutes: 7 },
  { step: "part-1-1-lesson-4a", label: "5-dars", part: "1-qism", title: "Uy, shahar, ustoz", minutes: 8 },
  { step: "part-1-1-lesson-4b", label: "5-dars", part: "2-qism", title: "Kundalik hayot, ovqat", minutes: 7 },
  { step: "part-1-1-lesson-5", label: "6-dars", title: "Imtihon kuni qoidalari", minutes: 2 },
  { step: "part-1-1-lesson-6", label: "7-dars", title: "Mashq va yakuniy sinov", minutes: 8 },
];

/** The Part 1.2 "Darslar" map: lessons 0–6 in order, with the names and times of lesson 0's roadmap (lesson 7 comes later). */
export const PART12_MAP: readonly MapLesson[] = [
  { step: "part-1-2-lesson-0", label: "0-dars", title: "Part 1.2 haqida", minutes: 1 },
  { step: "part-1-2-lesson-1", label: "1-dars", title: "Ikki sir", minutes: 4 },
  { step: "part-1-2-lesson-2", label: "2-dars", title: "Rasm skeleti", minutes: 10 },
  { step: "part-1-2-lesson-3", label: "3-dars", title: "Uchta savol turi", minutes: 8 },
  { step: "part-1-2-lesson-4", label: "4-dars", title: "To’liq 1.2", minutes: 5 },
  // v2 (Umid, 28 Dec): the free AI test right after the full answer (its step keeps its old name, so progress stays).
  { step: "part-1-2-lesson-7", label: "5-dars", title: "Bepul AI sinov" },
  { step: "part-1-2-lesson-5", label: "6-dars", title: "Imtihon kuni qoidalari", minutes: 2 },
  { step: "part-1-2-lesson-6", label: "7-dars", title: "Mashq va yakuniy sinov", minutes: 12 },
];

export type MapState = "done" | "current" | "next";

/** done = finished; current = the first unfinished lesson (the one to do now); next = the ones after it. */
export function mapStates(done: Readonly<Record<string, unknown>>, map: readonly MapLesson[] = PART2_MAP): MapState[] {
  const first = map.findIndex((l) => !done[l.step]);
  return map.map((l, i) => (done[l.step] ? "done" : i === first ? "current" : "next"));
}

/** The lesson before this one (‹ on a lesson's first screen opens it), or null for the first lesson and the intro. */
export function previousLesson(step: string): string | null {
  for (const map of [PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP]) {
    const i = map.findIndex((l) => l.step === step);
    if (i >= 0) return i > 0 ? map[i - 1].step : null;
  }
  return null;
}

/** Roadmap minutes of the lessons not finished yet, in these maps. Lessons without a roadmap time (the scored test) are left out, not guessed. */
export function minutesLeft(done: Readonly<Record<string, unknown>>, maps: readonly (readonly MapLesson[])[]): number {
  return maps.reduce((sum, map) => sum + map.reduce((n, l) => n + (done[l.step] || l.minutes === undefined ? 0 : l.minutes), 0), 0);
}

/** "~25 daqiqa qoldi", "~1 soat 20 daqiqa qoldi", "~2 soat qoldi" (rounded to the nearest 5 minutes; under 5 as it is); null when nothing is left. */
export function timeLeftText(minutes: number): string | null {
  if (minutes <= 0) return null;
  const m = minutes < 5 ? minutes : Math.round(minutes / 5) * 5;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  const text = h === 0 ? `${rest} daqiqa` : rest === 0 ? `${h} soat` : `${h} soat ${rest} daqiqa`;
  return `~${text} qoldi`;
}
