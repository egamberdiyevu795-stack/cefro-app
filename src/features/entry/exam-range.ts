import { isExamWhen, type ExamWhen } from "@/content/lesson-flow/speaking-intro";

const KEY = "cefro.examRange";

/** The answer of the start page, kept in this browser until the first lesson's last screen saves it with the chosen part. */
export function keepExamRange(range: ExamWhen): void {
  try {
    window.localStorage.setItem(KEY, range);
  } catch {
    // Not remembered: Home asks for the date anyway.
  }
}

export function keptExamRange(): ExamWhen | undefined {
  try {
    const value = window.localStorage.getItem(KEY);
    return isExamWhen(value) ? value : undefined;
  } catch {
    return undefined;
  }
}
