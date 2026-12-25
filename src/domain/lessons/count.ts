import { PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP } from "@/content/lesson-flow/map";

const STEPS = [...PART11_MAP, ...PART12_MAP, ...PART2_MAP, ...PART3_MAP].map((lesson) => lesson.step);

/** Lessons finished, out of every lesson of the four parts. The intros are not lessons; an old or unknown step never counts. */
export function lessonCount(done: Readonly<Record<string, unknown>>): { done: number; total: number } {
  return { done: STEPS.filter((step) => Boolean(done[step])).length, total: STEPS.length };
}
