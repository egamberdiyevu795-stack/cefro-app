/**
 * Part 1.1 lesson 4 became two lessons on 21 Dec 2026 (35 screens → 14 + 12). Progress saved before that is kept under the
 * old step; this reads it as the two halves: finished → both finished; stopped after the first stop point → half 1
 * finished, the second one goes on from the same question. Pure.
 */
export const LESSON_4 = "part-1-1-lesson-4";
export const LESSON_4A = "part-1-1-lesson-4a";
export const LESSON_4B = "part-1-1-lesson-4b";

/** Old screens: 0 intro · 1–15 five questions × (build, text visible, first letters) · 16 hidden round · 17 stop point · 18–32 · 33 hidden · 34 end. */
const OLD_STOP = 17;

/** The old screen's place in the new halves. A removed "text visible" screen goes to that question's next one. */
export function newPlace(old: number): { step: typeof LESSON_4A | typeof LESSON_4B; index: number } {
  if (old < OLD_STOP) {
    // Question 1 keeps its three screens; questions 2–5 have two.
    if (old <= 3) return { step: LESSON_4A, index: old };
    if (old === 16) return { step: LESSON_4A, index: 12 };
    const i = old - 4;
    return { step: LESSON_4A, index: 4 + 2 * Math.floor(i / 3) + (i % 3 ? 1 : 0) };
  }
  if (old <= OLD_STOP) return { step: LESSON_4B, index: 0 };
  if (old >= 33) return { step: LESSON_4B, index: 10 };
  const i = old - 18;
  return { step: LESSON_4B, index: 2 * Math.floor(i / 3) + (i % 3 ? 1 : 0) };
}

interface Place {
  index: number;
  at: number;
}

export function splitLesson4<R extends Place, P extends { done: Record<string, number>; resume: Record<string, R> }>(progress: P): P {
  const finished = progress.done[LESSON_4];
  const left = progress.resume[LESSON_4];
  if (!finished && !left) return progress;
  const done = { ...progress.done };
  const resume = { ...progress.resume };
  delete done[LESSON_4];
  delete resume[LESSON_4];
  const finish = (step: string, at: number) => {
    done[step] = done[step] ? Math.min(done[step], at) : at;
  };
  if (finished) {
    finish(LESSON_4A, finished);
    finish(LESSON_4B, finished);
  } else if (left) {
    const to = newPlace(left.index);
    if (to.step === LESSON_4B) finish(LESSON_4A, left.at);
    const now = resume[to.step];
    if (!done[to.step] && (!now || left.at > now.at)) resume[to.step] = { ...left, index: to.index };
  }
  return { ...progress, done, resume };
}
