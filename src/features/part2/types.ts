import type { Progress } from "./storage";

export interface TaskInfo {
  id: string;
  title: string;
  prompts: readonly string[];
}

/** What every lesson gets from the course. */
export interface LessonCtx {
  tasks: Record<string, TaskInfo>;
  progress: Progress;
  setDetail(key: string, value: string): void;
  /** A clean run of a chunk's last round (no peeks, no retries). */
  addClean(chunk: string): void;
  markPractised(taskId: string): void;
  /** Finish the lesson: logs it, ticks it, opens the next. */
  finish(): void;
  /** The cards of the plan: "short" = 1 card per tier. */
  plan: "short" | "full";
  setPlan(plan: "short" | "full"): void;
}

export interface LessonDef {
  id: "0" | "1" | "2" | "3a" | "3b" | "4" | "5" | "6" | "7" | "8";
  title: string;
  /** Minutes, as told in the roadmap. */
  time: string;
  /** What happens (the roadmap table). */
  what: string;
}

export const LESSONS: readonly LessonDef[] = [
  { id: "0", title: "Welcome", time: "~1 min", what: "The answer is a base, not a script. The roadmap, step by step." },
  { id: "1", title: "Answer all 3 questions", time: "~3 min", what: "Why each question matters. Spot the missing question." },
  { id: "2", title: "The START", time: "~5 min", what: "Why this method. Your details. Intro + Q1 sentence, in 3 rounds." },
  { id: "3a", title: "MIDDLE, part 1", time: "~5 min", what: "Advice and effort. 3 rounds." },
  { id: "3b", title: "MIDDLE, part 2", time: "~5 min", what: "Setback and progress. 3 rounds, then the join round." },
  { id: "4", title: "The END", time: "~5 min", what: "3 rounds, then the flip drill (happy ↔ bad) on a new card." },
  { id: "5", title: "Q3", time: "~4 min", what: "The 3-step frame, an example, and practice on a new Q3." },
  { id: "6", title: "Practice ladder", time: "3–7 cards", what: "Easy, normal, then hard cards. The emergency exit with a visible timer." },
  { id: "7", title: "Exam-day rules", time: "~3 min", what: "If this happens, do this. Exact words, audio and quick practice." },
  { id: "8", title: "Retest", time: "~5 min", what: "A new Part 2 card, scored like your first. Before and after." },
];
