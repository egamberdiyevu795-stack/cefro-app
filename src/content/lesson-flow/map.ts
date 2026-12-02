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

export type MapState = "done" | "current" | "next";

/** done = finished; current = the first unfinished lesson (the one to do now); next = the ones after it. */
export function mapStates(done: Readonly<Record<string, unknown>>): MapState[] {
  const first = PART2_MAP.findIndex((l) => !done[l.step]);
  return PART2_MAP.map((l, i) => (done[l.step] ? "done" : i === first ? "current" : "next"));
}

/** The lesson before this one (‹ on a lesson's first screen opens it), or null for the first lesson and the intro. */
export function previousLesson(step: string): string | null {
  const i = PART2_MAP.findIndex((l) => l.step === step);
  return i > 0 ? PART2_MAP[i - 1].step : null;
}
