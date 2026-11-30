import "server-only";
import { examPlan } from "@/content/lesson-flow";
import type { IntroExam } from "@/content/lesson-flow";
import { examDateState } from "@/domain/exam-date";
import { readExamDate } from "@/server/exam-date/exam-date-store";

/**
 * What the intro's last screen says about the exam: read from the date the student saved on the dashboard ("When is your
 * exam?"), exactly as the dashboard reads it (`readExamDate` + `examDateState`). No user (or no date, Skip, Remove) = not set.
 */
export async function introExamFor(userId: string | null, now: Date = new Date()): Promise<IntroExam> {
  const stored = userId ? await readExamDate(userId) : { examDate: null, examDateSkippedAt: null };
  return examPlan(examDateState(stored, now));
}
