import { getLessonFlow } from "@/content/lesson-flow";
import { PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP, type MapLesson } from "@/content/lesson-flow/map";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { QUICK_WIN_UI } from "./quick-win-copy";
import type { QuickWinId } from "./quick-win-copy";
import type { Weakness } from "./quick-wins";

/*
 * The lesson rule (docs/quick-wins.md, "Lesson rule (never a wrong lesson)"). It replaces the guessed cap -> lesson mapping.
 * Each lesson declares what it fixes; a part's lesson is then one of three, and no fallback ever reaches another part.
 * Order changed 21 Dec (Umid): a student who already does what the exam asks is never sent back to the lessons that teach it.
 *   1. a lesson declares the student's quick win or weakness -> that lesson ("exact"), finished course or not;
 *   2. nothing declared, the part's course not finished -> the first unfinished lesson of THAT part ("full");
 *   3. nothing declared, course finished -> the part's practice lesson ("practice").
 * Every lesson button opens the part's course page with the picked lesson highlighted (href.ts), so the student sees the
 * whole course and why this lesson, not a lesson out of context.
 * Pure and browser-safe; reads only the student's finished lesson steps.
 */

const MAPS: Record<ExamPartId, readonly MapLesson[]> = { "1.1": PART11_MAP, "1.2": PART12_MAP, "2": PART2_MAP, "3": PART3_MAP };

/** The part's practice lesson (docs/quick-wins.md: 1.1 6-dars, 1.2 6-dars, Part 2 7-dars Mashq, Part 3 6-dars). */
export const PRACTICE_LESSON: Record<ExamPartId, string> = {
  "1.1": "part-1-1-lesson-6",
  "1.2": "part-1-2-lesson-6",
  "2": "part-2-lesson-6",
  "3": "part-3-lesson-6",
};

/** The final test of each part's map: neither course nor "what to study", so it is never recommended by the rule. */
const FINAL_TEST: Record<ExamPartId, string> = {
  "1.1": "part-1-1-lesson-7",
  "1.2": "part-1-2-lesson-7",
  "2": "part-2-lesson-8",
  "3": "part-3-lesson-6",
};

/**
 * What each lesson fixes. The labels are Umid's draft table (docs/quick-wins.md) checked against each lesson's real content;
 * where the content shows a lesson teaches more or less than the draft says, the row says so (see the pull request).
 */
export interface LessonFixes {
  step: string;
  fixes: readonly (QuickWinId | Weakness)[];
}

export const LESSON_FIXES: Record<ExamPartId, readonly LessonFixes[]> = {
  "1.1": [
    // A skipped question (29 Dec) needs a way to start an answer, which is the formula.
    // Formula step 1 is a direct answer to the question, so an off-question answer is fixed here too (Umid, 8 Dec).
    { step: "part-1-1-lesson-2", fixes: ["QW-11-NOREASON", "QW-11-SHORT", "QW-11-OFFQ", "QW-2-MISSQ"] },
    { step: "part-1-1-lesson-3", fixes: ["grammar_range"] },
  ],
  "1.2": [
    { step: "part-1-2-lesson-2", fixes: ["QW-12-NOCOMPARE"] },
    { step: "part-1-2-lesson-3", fixes: ["QW-12-FOLLOWSHORT", "QW-2-MISSQ"] },
    { step: "part-1-2-lesson-5", fixes: ["QW-12-CUT"] },
  ],
  "2": [
    // QW-2-MISSQ with its question number goes to the lesson that teaches that question (PART2_MISSED_QUESTION_LESSON);
    // lesson 1 (what a missed question costs) only when the number is unknown.
    { step: "part-2-lesson-1", fixes: ["QW-2-MISSQ"] },
    { step: "part-2-lesson-3a", fixes: ["grammar_range", "vocabulary"] },
    { step: "part-2-lesson-3b", fixes: ["grammar_range", "vocabulary"] },
    { step: "part-2-lesson-5", fixes: ["QW-2-Q3STORY"] },
    { step: "part-2-lesson-7", fixes: ["QW-2-NOQ3TIME"] },
  ],
  "3": [
    { step: "part-3-lesson-1", fixes: ["QW-3-READ", "QW-3-SIDES"] },
    // 2-dars is two lessons: the linkers are taught in both halves, the conclusion ("I believe that ... because") only in 2b.
    { step: "part-3-lesson-2a", fixes: ["QW-3-NOLINKERS", "cohesion"] },
    { step: "part-3-lesson-2b", fixes: ["QW-3-NOLINKERS", "QW-3-NOOPINION", "cohesion"] },
    { step: "part-3-lesson-3", fixes: ["QW-3-READ"] },
  ],
};

/** Part 2: the lesson that teaches how to answer each question (Q1 javob boshi, Q2 javob oxiri, Q3 3-savol formulasi). */
export const PART2_MISSED_QUESTION_LESSON: Record<number, string> = { 1: "part-2-lesson-2", 2: "part-2-lesson-4", 3: "part-2-lesson-5" };

/** A missed question whose lesson depends on its number. Part 1.2: question 1 is the pictures, 2 and 3 are the follow-ups. */
const MISSED_QUESTION_LESSON: Partial<Record<ExamPartId, Record<number, string>>> = { "1.2": { 1: "part-1-2-lesson-2" }, "2": PART2_MISSED_QUESTION_LESSON };

/** The lessons of a part's course, in the map's order: its map without the intro (0-dars), the practice and the final test. */
export function courseSteps(part: ExamPartId): string[] {
  return MAPS[part].filter((l) => !l.step.endsWith("lesson-0") && l.step !== PRACTICE_LESSON[part] && l.step !== FINAL_TEST[part]).map((l) => l.step);
}

/** The lesson as the "Darslar" map names it: "1-dars: Ikki sir" (the button shows this, not "Part 3 · 1-dars"). */
export function lessonTitle(step: string): string {
  const entry = [...PART2_MAP, ...PART3_MAP, ...PART11_MAP, ...PART12_MAP].find((l) => l.step === step);
  return entry ? `${entry.label}: ${entry.title}` : (getLessonFlow(step)?.title ?? step);
}

/** Which of the three cases picked the lesson; each has its own approved line (QUICK_WIN_UI.lessonFull / lessonExact / lessonPractice). */
export type LessonKind = "full" | "exact" | "practice";

export interface LessonPick {
  step: string;
  title: string;
  kind: LessonKind;
}

const pick = (step: string, kind: LessonKind): LessonPick => ({ step, title: lessonTitle(step), kind });

/** The approved line under a lesson card, with the part's name where it has {part}. */
export function lessonLine(kind: LessonKind, partLabel: string): string {
  const text = kind === "full" ? QUICK_WIN_UI.lessonFull : kind === "exact" ? QUICK_WIN_UI.lessonExact : QUICK_WIN_UI.lessonPractice;
  return text.replace("{part}", partLabel);
}

export interface LessonSignals {
  /** The part's quick wins, biggest gain first. */
  quickWins: readonly QuickWinId[];
  weaknesses: readonly Weakness[];
  /** The question a quick win is about, when known (QW-2-MISSQ: which question was missed). */
  questions?: Partial<Record<QuickWinId, number>>;
}

/** At most this many lessons on a part's page. */
export const MAX_PART_LESSONS = 2;

/**
 * The part's lessons by the rule, best first: one ("full" or "practice") or up to two ("exact", one per signal in the order
 * quick wins then weaknesses). `done` is the student's finished lesson steps (any record keyed by step). Never empty.
 */
/** The question numbers of a part's quick wins, for `LessonSignals.questions`. */
export function questionsOf(quickWins: readonly { id: QuickWinId; question?: number | null }[]): Partial<Record<QuickWinId, number>> {
  const out: Partial<Record<QuickWinId, number>> = {};
  for (const q of quickWins) if (typeof q.question === "number" && out[q.id] === undefined) out[q.id] = q.question;
  return out;
}

export function lessonsFor(part: ExamPartId, done: Readonly<Record<string, unknown>>, signals: LessonSignals): LessonPick[] {
  const declared = LESSON_FIXES[part];
  const exact: LessonPick[] = [];
  for (const signal of [...signals.quickWins, ...signals.weaknesses]) {
    const missed = signal === "QW-2-MISSQ" ? MISSED_QUESTION_LESSON[part]?.[signals.questions?.["QW-2-MISSQ"] ?? 0] : undefined;
    const lesson = missed ? { step: missed } : declared.find((l) => l.fixes.includes(signal));
    if (lesson && !exact.some((e) => e.step === lesson.step)) exact.push(pick(lesson.step, "exact"));
    if (exact.length === MAX_PART_LESSONS) break;
  }
  if (exact.length > 0) return exact;
  const firstUnfinished = courseSteps(part).find((step) => !done[step]);
  return [firstUnfinished ? pick(firstUnfinished, "full") : pick(PRACTICE_LESSON[part], "practice")];
}

/** The lesson that fixes one signal (a quick win, with its question when known, or a weakness); null when no lesson declares it. */
export function lessonForSignal(part: ExamPartId, signal: QuickWinId | Weakness, question?: number | null): LessonPick | null {
  const missed = signal === "QW-2-MISSQ" ? MISSED_QUESTION_LESSON[part]?.[question ?? 0] : undefined;
  const lesson = missed ? { step: missed } : LESSON_FIXES[part].find((l) => l.fixes.includes(signal));
  return lesson ? pick(lesson.step, "exact") : null;
}
