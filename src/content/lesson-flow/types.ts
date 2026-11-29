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

/** What the student types in lessons 2, 3 and 4. Saved in the browser and used by every later lesson. */
export interface StudentDetails {
  /** "IELTS" or "CEFR". */
  exam?: string;
  year?: string;
  age?: string;
  /** English: "home", "school"… */
  where?: string;
  /** English: "my parents"… */
  who?: string;
  /** The school grade the student started English in: "7th"… "11th". */
  grade?: string;
  /** Hours a day: "1"… "4". */
  hours?: string;
  /** English: the university. */
  university?: string;
  /** Lesson 6 (Team card): what the student's role was, English ("to check our speaking"). */
  role?: string;
}

/** The four parts of the answer's memorised chunks; the middle is learned in two halves. */
export type ChunkKey = "start" | "middle1" | "middle2" | "end";

export interface LessonContext {
  intro: IntroContext;
  /** The student's pick on each task screen, by screen id. */
  answers: Record<string, string>;
  /** Wrong picks made on each retry task screen, by screen id. */
  mistakes: Record<string, number>;
  /** The student's own details (lesson 2 onwards), saved for every later lesson. */
  details: StudentDetails;
  /** Chunks marked for extra review (many peeks): the next warm-up asks for them first. */
  review: Partial<Record<ChunkKey, boolean>>;
  /** Interactive items the student has finished on this lesson (rounds, drills, speaking), by item id. */
  done: Record<string, boolean>;
  /** How long each practice answer was, in seconds, by item id (from the recording). */
  times: Record<string, number>;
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

/*
 * Answer text is a list of sentences; a sentence is a list of pieces. A piece is plain text unless it has a kind:
 *  - score:  a score line (green fill); tapping it shows `why`, a one-line reason.
 *  - slot:   a word that changes with the question (grey chip). Empty text shows "▢".
 *  - detail: the student's own detail (dashed box until filled, then plain text). Empty text shows "▢".
 *  - fill:   a gap filled in an example (highlighted).
 *  - bold:   a formula word (bold, not green).
 */
export type SegKind = "score" | "slot" | "detail" | "fill" | "bold";
export interface Seg {
  t: string;
  k?: SegKind;
  why?: string;
}
export type Sentence = Seg[];

/** Which question a block of the answer answers (its sentences get the brand bar and a Q badge). */
export type QNumber = 1 | 2 | 3;

export interface FormField {
  id: keyof StudentDetails;
  label: string;
  /** "chips": a row of chips (and "+ boshqa" when `other`); "number": a numeric field; "text": a free English field. */
  type: "chips" | "number" | "text";
  chips?: string[];
  /** "+ boshqa": the student can type their own, in English. */
  other?: boolean;
  /** The chips and the typed value are English words that go into the answer. */
  english?: boolean;
  hint?: string;
  placeholder?: string;
}

export interface SpeakStep {
  id: string;
  /** The line in the quick check (Uzbek). */
  label: string;
  /** The English words the speech check listens for (any one of them counts). */
  words: string[];
  /** What to say when the step is missing. */
  hint: string;
}

export type Item =
  | { kind: "msg"; text: string; tone?: "good" | "mistake" }
  | { kind: "card"; title?: string; lines: CardLine[] }
  | { kind: "results" }
  | {
      kind: "audio";
      speaker?: string;
      text: string;
      seconds?: number;
      /** The same text as sentences with highlighted pieces (replaces `text` on screen). */
      sentences?: Sentence[];
      q?: QNumber;
      /** A "Tinglash" button that reads the English aloud with the browser's voice. */
      listen?: boolean;
    }
  | {
      /** A block of the student's own answer text (the structure with gaps, their START, the notebook card…). */
      kind: "text";
      title?: string;
      sentences: Sentence[];
      q?: QNumber;
      /** A small key under the text. */
      legend?: Array<"score" | "slot">;
    }
  | { kind: "form"; id: string; fields: FormField[] }
  | {
      /** The three memorising rounds of one chunk: read aloud, half the words hidden, first letters only. */
      kind: "rounds";
      id: string;
      chunk: ChunkKey;
      sentences: Sentence[];
      q?: QNumber;
      /** A sentence that can also be heard slowly in round 1 (the hard conditional). */
      slow?: number;
    }
  | { kind: "join"; id: string; chunk: ChunkKey; cues: string[]; sentences: Sentence[]; intro: string }
  | {
      /** The flip drill: say the same END for the opposite outcome. `gaps` shows the END with ( ? ) where words change. */
      kind: "flip";
      id: string;
      gaps: Sentence[];
      target: Sentence[];
      help: CardLine[];
    }
  | {
      /** Speak for a while, then a quick no-score check of the formula words. Time comes from the recording. */
      kind: "speak";
      id: string;
      /** The aimed-for length. */
      seconds: number;
      /** Under this many seconds: "Biroz qisqa". */
      minSeconds: number;
      steps: SpeakStep[];
    }
  | {
      /** The 20-second warm-up: recall the parts learned so far from cue words. Never blocks. */
      kind: "warmup";
      seconds: number;
      /** Cue words, in order, per chunk already learned. */
      cues: Array<{ chunk: ChunkKey; name: string; words: string[] }>;
    }
  | {
      /** Lesson 6: the one-minute preparation. "Tayyorman" ends the wait early; either way the item is done. */
      kind: "prep";
      id: string;
      seconds: number;
      /** The help card for this card (slot words, the Q1 sentence); hidden on hard cards. */
      help?: CardLine[];
      helpTitle?: string;
    }
  | {
      /**
       * Lesson 6: speak the whole answer for up to 2 minutes. The time bar is marked by part (BOSHI 0:15, O’RTASI 1:10,
       * OXIRI 1:30, 3-SAVOL 2:00); at 1:30 the emergency exit shows. Time comes from the recording; the word check
       * (“people”, “because”, “for example”) uses speech-to-text where there is some, else ticks. Q1, Q2 and fluency
       * are always a self-check. Nothing is scored or sent.
       */
      kind: "practice";
      id: string;
      /** The emergency-exit sentence for this card (shown at 1:30). */
      exit: string;
      help?: CardLine[];
      helpTitle?: string;
      steps: SpeakStep[];
    }
  | {
      /** Lesson 7: the tappable rule cards. Tapping one opens its sheet. */
      kind: "rules";
    }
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
  /** The button appears only when this is true (the form is filled, the rounds are done). Absent = always. */
  ready?: (ctx: LessonContext) => boolean;
  /** Replaces the tracker and timer bar from this screen on (a milestone). */
  tracker?: Tracker;
  /** A grey "To’liq javobimni ko’rish" button next to the black one: the full answer, grouped by part. */
  fullAnswer?: Array<"start" | "middle" | "end" | "q3">;
  pinned?: Pinned;
  shape?: (ctx: LessonContext) => ShapeState;
  /** The big finish (lesson 1 complete). */
  finish?: boolean;
  /** The screen is left out for this student (the 1-day plan practises fewer cards). */
  skip?: (ctx: LessonContext) => boolean;
  /** A grey “Shpargalka” button next to the black one: the exam-day rules as a cheat sheet. */
  cheatSheet?: boolean;
}

export type PartState = "todo" | "current" | "done";
/** The answer tracker (BOSHI · O’RTASI · OXIRI · 3-SAVOL) and the 2-minute timer bar under it. */
export interface Tracker {
  states: [PartState, PartState, PartState, PartState];
  /** How much of the 2 minutes is ready, in seconds. */
  seconds: number;
}

export interface LessonFlow {
  /** URL step. */
  step: string;
  /** Top bar title; null for the intro. */
  title: string | null;
  /** Lesson number for the top bar's "N / 9"; null for the intro. */
  number: number | null;
  /** The tracker from the first screen (lessons 2 onwards); milestone screens replace it. */
  tracker?: Tracker;
  /** Where the last screen's button goes, and the optional small link. */
  next: { href: string; small?: { label: string; href: string } };
  screens: Screen[];
}

export const LESSONS_OF_PART = 9;
