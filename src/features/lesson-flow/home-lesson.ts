import { PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP, type MapLesson } from "@/content/lesson-flow/map";
import { SPEAKING_INTRO, SPEAKING_INTRO_STEP, type StartPart } from "@/content/lesson-flow/speaking-intro";
import { examPartLabel, type ExamPartId } from "@/domain/speaking/exam-part";

/*
 * Home's lesson: what the lessons card and the first black button open (spec 11 Dec). Pure: reads only the student's
 * progress (finished lessons, where unfinished ones were left, and the part chosen in "Speakingga tanishtiruv").
 *   1. A lesson left halfway, and nothing finished since → "continue": that lesson opens on the screen where it was left.
 *   2. Nothing started at all (a new student) → "intro": Speakingga tanishtiruv.
 *   3. Otherwise → "next": the next unfinished lesson of the chosen part (no choice: the part last worked on; else Part 1.2,
 *      today's default start). "all-done" when that part's lessons are all finished.
 */

export interface HomeLessonInput {
  done: Readonly<Record<string, number>>;
  /** Unfinished lessons: when each was last left (ms). */
  resumeAt: Readonly<Record<string, number>>;
  start?: StartPart;
}

export type HomeLesson =
  | { kind: "intro"; step: string; href: string; name: string }
  | { kind: "continue"; step: string; href: string; name: string }
  | { kind: "next"; step: string; href: string; name: string; part: ExamPartId; partLabel: string; doneInPart: number; total: number }
  | { kind: "all-done"; part: ExamPartId; partLabel: string; total: number };

const MAPS: ReadonlyArray<readonly [ExamPartId, readonly MapLesson[]]> = [
  ["1.1", PART11_MAP],
  ["1.2", PART12_MAP],
  ["2", PART2_MAP],
  ["3", PART3_MAP],
];

/** The one-time CEFRO intro ("CEFRO qanday o’rgatadi") is not a lesson of the course: it never counts as started. */
const NOT_COURSE = new Set(["intro"]);

function partOf(step: string): { part: ExamPartId; lesson: MapLesson } | null {
  for (const [part, map] of MAPS) {
    const lesson = map.find((l) => l.step === step);
    if (lesson) return { part, lesson };
  }
  return null;
}

/** "Part 2 · 3-dars (1-qism): Javob o’rtasi"; "Speakingga tanishtiruv". */
export function lessonName(step: string): string {
  if (step === SPEAKING_INTRO_STEP) return SPEAKING_INTRO.title ?? "Speakingga tanishtiruv";
  const found = partOf(step);
  if (!found) return step;
  const { part, lesson } = found;
  return `${examPartLabel(part)} · ${lesson.label}${lesson.part ? ` (${lesson.part})` : ""}: ${lesson.title}`;
}

const newest = (times: Readonly<Record<string, number>>): [string, number] | null => {
  let best: [string, number] | null = null;
  for (const [step, at] of Object.entries(times)) if (!NOT_COURSE.has(step) && (!best || at > best[1])) best = [step, at];
  return best;
};

export function homeLesson({ done, resumeAt, start }: HomeLessonInput): HomeLesson {
  const left = newest(resumeAt);
  const finished = newest(done);
  if (left && (!finished || left[1] >= finished[1])) return { kind: "continue", step: left[0], href: `/learn/${left[0]}`, name: lessonName(left[0]) };
  if (!finished) return { kind: "intro", step: SPEAKING_INTRO_STEP, href: `/learn/${SPEAKING_INTRO_STEP}`, name: lessonName(SPEAKING_INTRO_STEP) };

  // The chosen part; with no choice, the part of the lesson finished last (if it was a part lesson); else Part 1.2.
  const lastPart = partOf(finished[0])?.part;
  const part: ExamPartId = start && start !== "unknown" ? start : start === "unknown" ? "1.2" : (lastPart ?? "1.2");
  const full = MAPS.find(([p]) => p === part)![1];
  // A part's lesson 0 (its welcome) is shown once and skipped for a student already past it, so it is not "next" for them.
  const past = full.slice(1).some((l) => done[l.step] || resumeAt[l.step]);
  const map = past && !done[full[0].step] ? full.slice(1) : full;
  const next = map.find((l) => !done[l.step]);
  const doneInPart = full.filter((l) => done[l.step]).length;
  if (!next) return { kind: "all-done", part, partLabel: examPartLabel(part), total: full.length };
  return { kind: "next", step: next.step, href: `/learn/${next.step}`, name: lessonName(next.step), part, partLabel: examPartLabel(part), doneInPart, total: full.length };
}

/**
 * One part's lessons for its Home tile (owner, 15 Dec): done / total and the next lesson to open in that part (its first
 * lesson when none is done; the part's last lesson when all are). Pure.
 */
export function partLessonsTile(part: ExamPartId, done: Record<string, number>): { done: number; total: number; href: string; started: boolean } {
  const full = MAPS.find(([p]) => p === part)![1];
  const doneCount = full.filter((l) => done[l.step]).length;
  const past = full.slice(1).some((l) => done[l.step]);
  const map = past && !done[full[0].step] ? full.slice(1) : full;
  const next = map.find((l) => !done[l.step]) ?? full[full.length - 1];
  return { done: doneCount, total: full.length, href: `/learn/${next.step}`, started: doneCount > 0 };
}
