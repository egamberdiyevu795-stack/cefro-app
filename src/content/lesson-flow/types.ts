/*
 * Lesson-flow content (Version 2 teaching mode): the one-time CEFRO intro and Part 2 lessons 0 and 1.
 * The Uzbek text is copied word for word from the plan ("CEFRO Version 2 Plan: Teaching Mode"). {curly} values in the
 * plan are filled from `LessonContext`. Lessons arrive as a chat: every `msg` is one message bubble.
 */

export type PartKey = "1.1" | "1.2" | "2" | "3";

export interface PartResult {
  part: PartKey;
  /** Level label of the student's result for that part (e.g. "B1"). */
  level: string;
}

/** What the intro fills in for each student. */
export interface IntroContext {
  /** The part with the biggest loss. */
  weakest: PartKey;
  /** The student's four part results; empty when none are known (no tiles are shown). */
  results: PartResult[];
  /** Whole days until the exam, or null when the student has no exam date ("Hali aniq emas"). */
  daysToExam: number | null;
  minutesPerDay: number;
}

export interface LessonContext {
  intro: IntroContext;
  /** The student's pick on each task screen, by screen id. */
  answers: Record<string, string>;
  /** Wrong picks made on each retry task screen, by screen id. */
  mistakes: Record<string, number>;
}

export interface CardLine {
  text: string;
  mark?: "check" | "cross";
}

export interface ChoiceOption {
  id: string;
  label: string;
  /** English answer options stay English; Uzbek buttons are plain labels. */
  english?: boolean;
  correct?: boolean;
  /** Retry tasks: the green messages shown when this (correct) option is picked. */
  right?: string[];
  /** Retry tasks: the amber messages shown when this wrong option is picked. */
  wrong?: string[];
}

export type Item =
  | { kind: "msg"; text: string; tone?: "good" | "mistake" }
  | { kind: "card"; title?: string; lines: CardLine[] }
  | { kind: "results" }
  | { kind: "audio"; speaker?: string; text: string; seconds?: number }
  | {
      kind: "choice";
      id: string;
      options: ChoiceOption[];
      /** Picking one moves straight to the next screen (the options are the screen's buttons). */
      advance?: boolean;
      /** Wrong picks fade and the student picks again; the screen continues once it is correct. */
      retry?: boolean;
      layout: "row" | "stack";
    };

export type ShapeState = "calm" | "correct" | "mistake" | "waiting";

export interface Pinned {
  /** The speaking task whose card is pinned (`getSpeakingTask`). */
  taskId: string;
  /** The question to highlight (1–3). */
  highlight?: 1 | 2 | 3;
  /** Marks under each question (screen 1.3: ✓ ✓ ✗). */
  marks?: Array<"check" | "cross" | null>;
}

export interface Screen {
  id: string;
  title?: string;
  items: (ctx: LessonContext) => Item[];
  /** The black button. Absent when a pick in the screen moves on. */
  button?: (ctx: LessonContext) => string;
  pinned?: Pinned;
  shape?: (ctx: LessonContext) => ShapeState;
  /** The big finish (lesson 1 complete). */
  finish?: boolean;
}

export interface LessonFlow {
  /** URL step. */
  step: string;
  /** Top bar title; null for the intro. */
  title: string | null;
  /** Lesson number for the top bar's "N / 9"; null for the intro. */
  number: number | null;
  /** Where the last screen's button goes, and the optional small link. */
  next: { href: string; small?: { label: string; href: string } };
  screens: Screen[];
}

export const LESSONS_OF_PART = 9;
