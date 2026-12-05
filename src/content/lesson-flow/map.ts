/**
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
  { step: "part-2-lesson-0", label: "0-dars", title: "Part 2 va usul", minutes: 2 },
  { step: "part-2-lesson-1", label: "1-dars", title: "Uchta savol", minutes: 3 },
  { step: "part-2-lesson-2", label: "2-dars", title: "Javob boshi", minutes: 12 },
  { step: "part-2-lesson-3a", label: "3-dars", part: "1-qism", title: "Javob o’rtasi", minutes: 10 },
  { step: "part-2-lesson-3b", label: "3-dars", part: "2-qism", title: "Javob o’rtasi", minutes: 10 },
  { step: "part-2-lesson-4", label: "4-dars", title: "Javob oxiri", minutes: 12 },
  { step: "part-2-lesson-5", label: "5-dars", title: "3-savol formulasi", minutes: 4 },
  { step: "part-2-lesson-bridge", label: "6-dars", title: "Ko’prik topish", minutes: 10 },
  { step: "part-2-lesson-6", label: "7-dars", title: "Mashq" },
  { step: "part-2-lesson-7", label: "8-dars", title: "Imtihon kuni qoidalari", minutes: 5 },
  { step: "part-2-lesson-8", label: "9-dars", title: "Yakuniy sinov", minutes: 5 },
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

/** The Part 1.1 "Darslar" map: lessons 0–6 in order, with the names and times of lesson 0's roadmap (lesson 7 comes later). */
export const PART11_MAP: readonly MapLesson[] = [
  { step: "part-1-1-lesson-0", label: "0-dars", title: "Part 1.1 haqida", minutes: 1 },
  { step: "part-1-1-lesson-1", label: "1-dars", title: "Ikki sir", minutes: 3 },
  { step: "part-1-1-lesson-2", label: "2-dars", title: "Javob formulasi", minutes: 6 },
  { step: "part-1-1-lesson-3", label: "3-dars", title: "5 ta kuchli tuzilma", minutes: 8 },
  { step: "part-1-1-lesson-4", label: "4-dars", title: "Mening javoblarim", minutes: 18 },
  { step: "part-1-1-lesson-5", label: "5-dars", title: "Imtihon kuni qoidalari", minutes: 2 },
  { step: "part-1-1-lesson-6", label: "6-dars", title: "Mashq va yakuniy sinov", minutes: 8 },
  { step: "part-1-1-lesson-7", label: "7-dars", title: "Yakuniy sinov" },
];

/** The Part 1.2 "Darslar" map: lessons 0–6 in order, with the names and times of lesson 0's roadmap (lesson 7 comes later). */
export const PART12_MAP: readonly MapLesson[] = [
  { step: "part-1-2-lesson-0", label: "0-dars", title: "Part 1.2 haqida", minutes: 1 },
  { step: "part-1-2-lesson-1", label: "1-dars", title: "Ikki sir", minutes: 4 },
  { step: "part-1-2-lesson-2", label: "2-dars", title: "Rasm skeleti", minutes: 14 },
  { step: "part-1-2-lesson-3", label: "3-dars", title: "Uchta savol turi", minutes: 12 },
  { step: "part-1-2-lesson-4", label: "4-dars", title: "To’liq 1.2", minutes: 5 },
  { step: "part-1-2-lesson-5", label: "5-dars", title: "Imtihon kuni qoidalari", minutes: 2 },
  { step: "part-1-2-lesson-6", label: "6-dars", title: "Mashq va yakuniy sinov", minutes: 12 },
  { step: "part-1-2-lesson-7", label: "7-dars", title: "Yakuniy sinov" },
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
