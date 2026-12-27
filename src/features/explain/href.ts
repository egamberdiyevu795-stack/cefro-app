import type { ExamPartId } from "@/domain/speaking/exam-part";
import { withMock } from "@/features/demo/demo-mode";

/** Where a part's own lessons are (the "all lessons of this part" link). */
export function partLessonsHref(part: ExamPartId, demo = false): string {
  const href = part === "1.1" ? "/learn?part=1.1" : part === "1.2" ? "/learn?part=1.2" : part === "3" ? "/learn/part-3" : "/learn";
  return demo ? withMock(href) : href;
}

/** The query key of the lesson a course page highlights ("Sizga shu dars kerak"). */
export const FOCUS_PARAM = "dars";

/** On a lesson opened from a course page that a result sent the student to: the one-time intro is skipped. */
export const FROM_RESULT_PARAM = "natija";

/**
 * A lesson button from a result (21 Dec, Umid): the part's course page with this lesson highlighted, never the lesson alone,
 * so the student sees the whole course and where the lesson sits in it.
 */
export function focusLessonHref(part: ExamPartId, step: string, demo = false): string {
  const base = partLessonsHref(part);
  const href = `${base}${base.includes("?") ? "&" : "?"}${FOCUS_PARAM}=${encodeURIComponent(step)}`;
  return demo ? withMock(href) : href;
}

/** The part a lesson step belongs to ("part-1-2-lesson-3" → "1.2"); null for a step outside the four parts' courses. */
export function partOfStep(step: string): ExamPartId | null {
  if (step.startsWith("part-1-1-")) return "1.1";
  if (step.startsWith("part-1-2-")) return "1.2";
  if (step.startsWith("part-2-")) return "2";
  if (step.startsWith("part-3-")) return "3";
  return null;
}

/** A lesson step's page. */
export function lessonStepHref(step: string, demo = false): string {
  const href = `/learn/${encodeURIComponent(step)}`;
  return demo ? withMock(href) : href;
}

/** A teacher report with every lesson link in mock mode (`?mock=1`). */
export function withMockLinks<T extends { main: { lessonHref: string }; others: { lessonHref: string }[] }>(report: T): T {
  return { ...report, main: { ...report.main, lessonHref: withMock(report.main.lessonHref) }, others: report.others.map((o) => ({ ...o, lessonHref: withMock(o.lessonHref) })) };
}
