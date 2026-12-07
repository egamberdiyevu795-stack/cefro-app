import { getLessonFlow } from "@/content/lesson-flow";
import { PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP } from "@/content/lesson-flow/map";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import type { CapKind } from "./types";

/*
 * The lesson that teaches what a binding cap measures, used when no approved shortcut fires (so every weak part gets a
 * lesson). questions -> the part's question-coverage lesson, language -> its structures / key phrases, coverage -> both
 * sides, prompt reading -> own words. Part 2's question cap names the lesson of the question that was missed.
 */
const PART2_QUESTION_LESSON: Record<number, string> = { 1: "part-2-lesson-2", 2: "part-2-lesson-4", 3: "part-2-lesson-5" };

const LESSON: Record<ExamPartId, Partial<Record<CapKind, string>>> = {
  "1.1": { questions: "part-1-1-lesson-2", language: "part-1-1-lesson-3" },
  "1.2": { questions: "part-1-2-lesson-3", coverage: "part-1-2-lesson-2", language: "part-1-2-lesson-2" },
  "2": { questions: "part-2-lesson-2", language: "part-2-lesson-3a" },
  "3": { coverage: "part-3-lesson-1", prompt_reading: "part-3-lesson-1", language: "part-3-lesson-2a", questions: "part-3-lesson-1" },
};

/** The lesson for a binding cap of a part; `question` (1-based, Part 2) picks the lesson of the missed question. */
export function capLesson(part: ExamPartId, kind: CapKind, question?: number): { step: string; title: string } {
  const step = (part === "2" && kind === "questions" && question ? PART2_QUESTION_LESSON[question] : undefined) ?? LESSON[part][kind] ?? LESSON[part].questions ?? "part-2-lesson-2";
  return { step, title: lessonTitle(step) };
}

/** The lesson as the "Darslar" map names it: "1-dars: Ikki sir" (the button shows this, not "Part 3 · 1-dars"). */
export function lessonTitle(step: string): string {
  const entry = [...PART2_MAP, ...PART3_MAP, ...PART11_MAP, ...PART12_MAP].find((l) => l.step === step);
  return entry ? `${entry.label}: ${entry.title}` : (getLessonFlow(step)?.title ?? step);
}
