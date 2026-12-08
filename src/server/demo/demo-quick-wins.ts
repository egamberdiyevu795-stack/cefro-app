import "server-only";
import type { AttemptView } from "@/domain/speaking/attempt";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { courseSteps } from "@/features/explain/lesson-rule";
import { lastSentence } from "@/features/shortcuts/detectors";

/*
 * Demo data for the quick wins (mock mode only: no account, no database, no model call). What the extra call would have
 * stored for a demo answer: one id from the part's AI list, quoting the answer's own last sentence (so the quote is always
 * verbatim), and one weakness where the part has a lesson for it. And which lessons the demo student has finished, so the
 * three cases of the lesson rule can all be seen: Part 1.2 not finished ("full"), the others finished ("exact" or "practice").
 */

const DEMO_ID: Record<ExamPartId, "QW-11-NOREASON" | "QW-12-NOCOMPARE" | "QW-2-Q3STORY" | "QW-3-NOOPINION"> = {
  "1.1": "QW-11-NOREASON",
  "1.2": "QW-12-NOCOMPARE",
  "2": "QW-2-Q3STORY",
  "3": "QW-3-NOOPINION",
};
const DEMO_WEAKNESS: Partial<Record<ExamPartId, string>> = { "1.1": "grammar_range", "3": "cohesion" };

export function demoQuickWins(part: ExamPartId, transcript: string): NonNullable<AttemptView["quickWins"]> {
  const quote = lastSentence(transcript).slice(0, 120);
  return { quickWins: quote ? [{ id: DEMO_ID[part], quote }] : [], weaknesses: DEMO_WEAKNESS[part] ? [DEMO_WEAKNESS[part]!] : [] };
}

/** The demo student's finished lessons: every part's course except Part 1.2's. */
export function demoLessonsDone(): Record<string, number> {
  const done: Record<string, number> = {};
  for (const part of ["1.1", "2", "3"] as const) for (const step of courseSteps(part)) done[step] = Date.parse("2026-10-20T09:00:00Z");
  return done;
}
