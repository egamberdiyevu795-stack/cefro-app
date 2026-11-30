import type { ExamDateState } from "@/domain/exam-date";
import type { IntroExam } from "./types";

/**
 * The lesson minutes still to do for a student who is starting: the Part 2 course is "~1 soat" in total (lesson 0's
 * roadmap, 30 Nov: lessons 2–4 take 10–25 minutes each with the details form, three rounds, repeats and the notebook).
 * An estimate: replace it with the median real time from the lesson logs after the first students.
 */
export const REMAINING_LESSON_MINUTES = 60;

/** Minutes per day = remaining lesson minutes ÷ days left, rounded up to the next 5, at least 10. */
export function minutesPerDay(days: number, remaining: number = REMAINING_LESSON_MINUTES): number {
  if (days < 1) return Math.max(10, Math.ceil(remaining / 5) * 5);
  return Math.max(10, Math.ceil(remaining / days / 5) * 5);
}

/** The intro's screen 4 case for a number of whole days left (0 = today, 1 = tomorrow). */
export function examFromDays(days: number): IntroExam {
  if (days <= 0) return { kind: "today" };
  if (days === 1) return { kind: "tomorrow" };
  return { kind: "days", days, minutesPerDay: minutesPerDay(days) };
}

/**
 * From the dashboard's saved exam date: a date today or later → days left; a saved date that has passed → "passed" (the
 * student is asked for a new one); no date, Skip or Remove → "none" (the 14-day plan).
 */
export function examPlan(state: ExamDateState): IntroExam {
  if (state.kind === "countdown") return examFromDays(state.days);
  if (state.kind === "ask_again") return { kind: "passed" };
  return { kind: "none" };
}
