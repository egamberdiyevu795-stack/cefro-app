/*
 * Lesson-flow content (Version 2 teaching mode): the one-time CEFRO intro and Part 2 lessons 0 and 1.
 * The Uzbek text is copied word for word from the plan ("CEFRO Version 2 Plan: Teaching Mode"). {curly} values in the
 * plan are filled from `LessonContext`. Lessons arrive as a chat: every `msg` is one message bubble.
 */

/** What the intro fills in for each student. */
export interface IntroContext {
  /** The student's saved exam date, as the intro's last screen reads it. */
  exam: IntroExam;
}

export type IntroExam =
  /** 2 or more days away; `minutesPerDay` = remaining lesson minutes ÷ days, rounded up to 5, at least 10. */
  | { kind: "days"; days: number; minutesPerDay: number }
  | { kind: "tomorrow" }
  | { kind: "today" }
  /** No date ("Hali aniq emas"), Skip or Remove: the 14-day plan. */
  | { kind: "none" }
  /** The saved date has passed. */
  | { kind: "passed" };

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
  /** The last screen of a lesson: its small "later" link and the milestone sound. */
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
