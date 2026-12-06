import type { ExamPartId } from "@/domain/speaking/exam-part";
import { withMock } from "@/features/demo/demo-mode";

/** Where a part's own lessons are (the "all lessons of this part" link). */
export function partLessonsHref(part: ExamPartId, demo = false): string {
  const href = part === "1.1" ? "/learn?part=1.1" : part === "1.2" ? "/learn?part=1.2" : part === "3" ? "/learn/part-3" : "/learn";
  return demo ? withMock(href) : href;
}

/** A lesson step's page. */
export function lessonStepHref(step: string, demo = false): string {
  const href = `/learn/${encodeURIComponent(step)}`;
  return demo ? withMock(href) : href;
}
