import type { ChunkId } from "@/domain/part2/answer";
import type { ExtraDetails, StartDetails } from "@/domain/part2/start-details";
import type { Part11MapState, Part11Piece } from "./part1-1-pieces";
import type { Part12MapState, Part12Piece } from "./part1-2-pieces";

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
  /** The student's five START details as entered so far (lesson 2; saved for later lessons). */
  details: StartDetails;
  /** The grade, hours a day and university the student entered in lessons 3 and 4 (saved for later lessons). */
  extras: ExtraDetails;
  /** Peeks made in each memorising round so far (this lesson). */
  roundPeeks: Partial<Record<1 | 2 | 3 | 4 | 5, number>>;
  /** The student's pick on each task screen, by screen id. */
  answers: Record<string, string>;
  /** Wrong picks made on each retry task screen, by screen id. */
  mistakes: Record<string, number>;
  /** Lesson 6: how long each practice answer was, in seconds, by card key (from the recording). */
  practice?: Record<string, number>;
  /** Lesson 6, Team card: the role the student picked (English). */
  role?: string;
  /** The free checks of each whole answer spoken in this lesson (lessons 6 and 8), by card key. */
  checks?: Record<string, AnswerCheck>;
  /** What lesson 6 left for lesson 8 (kept in this browser): the cards practised and the first whole answer's checks. */
  lesson6?: Lesson6Record;
  /** Part 1.2: the answers of finished lessons, by step (kept in this browser): lesson 6 compares with lesson 4. */
  finished?: Record<string, Record<string, string>>;
  /** Part 1.1 / 1.2 lesson 7: the owner switched "AI baholi 7-dars" on for this student (read on the server). */
  lesson7Ai?: boolean;
  /**
   * Part 1.2 lesson 7: the free scored test is open ("ai"), already used ("used"), over this student's limit ("limit"), or
   * AI scoring is paused / the whole app's daily budget is reached ("unavailable"); decided on the server.
   */
  lesson7State?: "ai" | "used" | "limit" | "unavailable";
  /** The free scored test is the only free AI check of this part: later ones cost money (no daily free answer is set). */
  lesson7PaidNext?: boolean;
  /** Part 3 lesson 6: what lesson 4 kept in this browser (its `p3-4-result`), for the side-by-side result. */
  lesson4?: string;
  /** Speakingga tanishtiruv: the part the student's latest mock result recommends (lesson rule), tagged on the last screen. */
  startRecommended?: string;
}

/** The free checks of one whole answer (lessons 6 and 8): no AI, nothing sent. */
export interface AnswerCheck {
  /** The card's key (ladder.ts). */
  card: string;
  /** When the take started (ms): tells one take from the next. */
  at: number;
  /** The recording's length. */
  seconds: number;
  /** The question-3 formula words, heard by the browser or ticked by the student. */
  q3: { people: boolean; because: boolean; example: boolean };
  /** The student's self-check: question 1 (BOSHI) and question 2 (OXIRI) answered. */
  q1: boolean;
  q2: boolean;
}

export interface Lesson6Record {
  /** Card keys practised in lesson 6. */
  practised: string[];
  /** The student's first whole answer in lesson 6. */
  first?: AnswerCheck;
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
  /** A small grey tag next to the label ("Mock natijangiz bo‘yicha tavsiya"). */
  tag?: string;
}

export type Item =
  /** `**bold**` parts are bold; `[[gap:yil]]` is a detail gap (dashed box with its label) and `[[topic:happy days]]` the topic chip, as in the START card. */
  | { kind: "msg"; text: string; tone?: "good" | "mistake" }
  | { kind: "card"; title?: string; lines: CardLine[] }
  /** A score ladder: each row's score big on the left; the `goal` row is highlighted. */
  | { kind: "score-ladder"; title?: string; rows: { score: string; text: string; goal?: boolean }[] }
  /** `**bold**` parts of `text` are the formula words. `listen` adds a "Tinglash" button (the browser's voice). */
  | { kind: "audio"; speaker?: string; text: string; seconds?: number; listen?: boolean; listenPhrases?: string[] }
  /** The START (lesson 2): `empty` = the structure with gaps; `example` = Sherbek's filled START; `personal` = the student's own. */
  | { kind: "start"; mode: "empty" | "example" | "personal" }
  /** The student's five details (lesson 2.4). */
  | { kind: "details-form" }
  /** One memorising round of a part: read aloud (1), first letters (2), every word hidden (3). */
  | { kind: "round"; id: string; round: 1 | 2 | 3; chunk?: ChunkId; afterPass?: string[]; advance?: boolean }
  /** The student's own chunk text (lessons 3 and 4): score lines tap for a reason; the END gets Q2 badges. */
  | { kind: "chunk"; chunk: ChunkId; title?: string }
  /** A plain copy of a part to write in the notebook (end of lessons 2–4). */
  | { kind: "notebook"; part: "start" | "middle1" | "middle" | "end" }
  /** The grade and hours (lesson 3a) or the university (lesson 4). */
  | { kind: "extras-form"; form: "middle" | "university" | "medicine" | "friend1" }
  /** A student's own story map for the bridge lesson. */
  | { kind: "bridge-map" }
  | { kind: "bridge-map-peek" }
  | { kind: "folded"; label: string; text: string }
  /** A Part 1.2 piece (part1-2-pieces.ts); one with a non-empty `id` holds the black button back until it is done. */
  | { kind: "p12"; id: string; piece: Part12Piece }
  /** A Part 1.1 piece (part1-1-pieces.ts), the same way. */
  | { kind: "p11"; id: string; piece: Part11Piece }
  | { kind: "bridge-attempt"; id: string; phrases?: [string, string] }
  /** Lesson 4: the same END for the opposite outcome, only the changing words ( ? ). */
  | { kind: "flip"; id: string; advance?: boolean }
  /** Lesson 5: say the question-3 formula for about 30 seconds, then a quick no-score check. */
  | { kind: "speak"; id: string }
  /**
   * Lesson 6: the one-minute preparation of a card (“Tayyorman” ends the wait); easy and normal cards show the help card.
   * `exam` (lesson 8): no help, as in the exam.
   */
  | { kind: "prep"; id: string; card: string; exam?: boolean; startOnTap?: boolean; mapPeek?: boolean; finishEarly?: boolean; hideHelp?: boolean }
  /**
   * Lesson 6: the whole answer in up to 2 minutes, marked by part, with the 1:30 emergency exit; self-check after.
   * `exam` (lesson 8): one take, no help and no exit banner; the self-check asks only for questions 1 and 2.
   */
  | { kind: "practice"; id: string; card: string; exam?: boolean }
  /** Lesson 8: the final test's free checks next to the student's first whole answer in lesson 6. */
  | { kind: "final-compare"; card: string }
  /** Lesson 6, hard cards: `own` = the student's answer as it stands, `bridge` = the two lines to add, `example` = the full answer with them. */
  | { kind: "ladder-text"; card: string; part: "own" | "bridge" | "example" }
  /** Lesson 6, Team card: the role to pick. */
  | { kind: "role-form" }
  /** Lesson 7: the eight tappable rule cards. */
  | { kind: "rules"; /** Part 3 lesson 5: its nine rules (part3-rules.ts) instead of Part 2's eight. */ set?: "part3" }
  /*
   * Part 3 pieces (shared; Part 1.1 reuses them). The cards are CEFRO's own practice cards (part3-cards.ts).
   * `p3-task`: the task card in full (statement, FOR and AGAINST), words tap for their Uzbek meaning; `highlight` marks one point.
   */
  | { kind: "p3-task"; card: string; title?: string; highlight?: string; tapWords?: boolean; /** The 5 ready-reason chips under every point (lesson 6, easy card). */ reasons?: boolean }
  /** An example answer's recording (a placeholder file until Umid sends it) with its English text shown under it. */
  | { kind: "p3-audio"; audio: string; speaker?: string; text: string; seconds?: number }
  /** The skeleton (or some of its parts): `preview` = only the shape, `gaps` = readable with grey gap chips, `ideas` = filled from card 1, `parens` = gaps as ( ). */
  | { kind: "p3-skeleton"; parts: Part3PartLabel[]; fill: "preview" | "gaps" | "ideas" | "parens"; audio?: { audio: string; seconds: number } }
  /** One memorising round of some parts of the skeleton: full (1) → first letters (2) → hidden (3). The ideas stay visible. */
  | { kind: "p3-round"; id: string; round: 1 | 2 | 3; parts: Part3PartLabel[]; advance?: boolean }
  /*
   * Part 3 lessons 3 and 4 (B2). Each screen of speaking or tapping is one self-contained piece that reports its result with `onTaskDone`.
   * `p3-reasons`: the 5 ready reasons as chips with one worked example. `p3-build`: tap the full sentence, then a reason
   * (step 2 opens when step 1 is right; `advance` moves on when both are done). `p3-say`: say each point as a full sentence + reason
   * (free check, self-check where there is no speech recognition). `p3-prep`: the one-minute preparation (timer starts on tap).
   * `p3-answer`: the 2-minute answer. `p3-result`: its free checks and hints. `p3-flip`: the other side's conclusion.
   * `p3-map`: the answer map in the chat. `p3-my-answer`: the student's answer, folded.
   */
  | { kind: "p3-reasons"; example: string }
  | { kind: "p3-build"; id: string; card: string; point: string; step1: Part3BuildStep; step2: Part3BuildStep; advance?: boolean }
  | { kind: "p3-say"; id: string; card: string; points: Part3SayPoint[] }
  | { kind: "p3-prep"; id: string; card: string; advance?: boolean; mode?: Part3Mode }
  | { kind: "p3-answer"; id: string; card: string; advance?: boolean; mode?: Part3Mode; /** The answer id of the preparation this answer follows (default: lesson 4's). */ prep?: string }
  | { kind: "p3-result"; id: string; card: string; /** The answer id this result judges (default: lesson 4's). */ from?: string }
  /** Lesson 6.3: the final test's checks next to lesson 4's (only the final column when lesson 4 has none). */
  | { kind: "p3-compare"; id: string; card: string; from: string }
  | { kind: "p3-flip"; id: string; card: string; advance?: boolean }
  | { kind: "p3-map"; map: AnswerMapState }
  | { kind: "p3-my-answer"; card: string }
  /**
   * Speakingga tanishtiruv, last screen (owner, 13 Dec): the SPEAKING exam's exact date first. `id` keeps the date
   * ("YYYY-MM-DD") or "unknown" ("Aniq sanani bilmayman", a small link: the range question `rangeId` then shows). A date
   * also fills `rangeId` with how far away it is, so everything that reads the range keeps working.
   */
  | { kind: "exam-date"; id: string; rangeId: string }
  /** Speakingga tanishtiruv, "Aqlli reja" (owner, 27 Dec): the points aimed for in each part, kept as "5-4-3-3" (score-plan.ts). */
  | { kind: "score-plan"; id: string }
  | {
      kind: "choice";
      id: string;
      options: ChoiceOption[];
      /** Picking one moves straight to the next screen (the options are the screen's buttons). */
      advance?: boolean;
      /** Wrong picks fade and the student picks again; the screen continues once it is correct. */
      retry?: boolean;
      /**
       * P1.1-U3: a spotting pick with no gate. The pick stays on screen with its option marked, the feedback appears under
       * the question (`right` for the correct option, `wrong` for the others) and the black button moves on.
       */
      reveal?: boolean;
      /** The options keep the order written here (no per-student shuffle). */
      ordered?: boolean;
      /** A plain pick with no gate and no feedback: the chosen card is highlighted and can be changed (Speakingga tanishtiruv, screen 9). */
      free?: boolean;
      layout: "row" | "stack";
    };

/**
 * How much help a card gives (lesson 6, spec 6.2): `help` = the 5 ready reasons under every point ("always"), one tap away
 * ("tap") or none; `ticks` = the points tap to mark a choice (and the side switch); `banners` = the 1:00 and 1:45 lines.
 * Lesson 4 (no mode) = ticks and banners, no reason chips. "Skeletni ko’rish" is always one tap away.
 */
export interface Part3Mode {
  help: "always" | "tap" | "none";
  ticks: boolean;
  banners: boolean;
}

/** One step of a `p3-build` point: the question (a chat message), the options and what each says. */
export interface Part3BuildStep {
  prompt: string;
  options: Array<{ label: string; /** A small grey chip (the reason's kind). */ chip?: string; correct: boolean; /** Green line when picked and right; amber line when wrong. */ note?: string }>;
}
export interface Part3SayPoint {
  side: "FOR" | "AGAINST";
  point: string;
}

export type Part3PartLabel = "KIRISH" | "TARAFDOR" | "QARSHI" | "XULOSA";

/** The answer map (Part 3, from lesson 2): the four parts, grey = not reached, blue = done or in progress; markers at 1:00 and 1:45. */
export interface AnswerMapState {
  parts: [MapPartState, MapPartState, MapPartState, MapPartState];
  /** Seconds spoken so far ("Javobingiz 0:00 / 2:00"). */
  seconds?: number;
}
export type MapPartState = "done" | "progress" | undefined;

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
  /** The button stays disabled until this is true (screen 2.4: all five details filled). */
  ready?: (ctx: LessonContext) => boolean;
  /** Leaving this screen saves the student's details (lesson 2.4). */
  saveDetails?: boolean;
  /** Leaving this screen saves the grade, hours and university (lessons 3a and 4). */
  saveExtras?: boolean;
  /** Leaving this screen saves the score plan (Speakingga tanishtiruv): the id of its `score-plan` answer. */
  savePlan?: string;
  /** The answer tracker's BOSHI: "progress" while lesson 2 builds it, "done" at the milestone. */
  boshi?: "progress" | "done";
  /** The tracker's O’RTASI, OXIRI and 3-SAVOL (lessons 3–5): "progress" while it is built, "done" at its milestone. */
  ortasi?: "progress" | "done";
  oxiri?: "progress" | "done";
  savol3?: "progress" | "done";
  /** A grey "To’liq javobimni ko’rish" button next to the black one (the whole answer so far, by part). */
  fullAnswer?: boolean;
  /** The 2-minute timer bar, filled to this many seconds (from lesson 2). */
  timer?: number;
  /**
   * The speaking card this screen belongs to (lesson 6). A lesson with more than one card counts cards in the header
   * ("Mavzu 2/4") and in a segmented progress bar, and the answer map starts again (grey, 0:00) for each card.
   */
  card?: string;
  /** Part 3: the answer map under the top bar. */
  answerMap?: AnswerMapState;
  /** Part 3: a small grey link that jumps to another screen of the lesson and keeps `answerId` = "skipped" (2b: "Hozir daftarim yo’q"). */
  skipTo?: { label: string; screenId: string; answerId: string };
  pinned?: Pinned;
  /** The pinned card when it depends on the student (lesson 8: a card not practised in lesson 6); any Part 2 card. */
  pinnedFor?: (ctx: LessonContext) => Pinned;
  /** The last screen of a lesson: its small "later" link and the milestone sound. */
  finish?: boolean;
  /** Left out for this student (lesson 6: the 1-day plan practises fewer cards). */
  skip?: (ctx: LessonContext) => boolean;
  /** A grey “Shpargalka” button next to the black one: the exam-day rules on one sheet (lesson 7). */
  cheatSheet?: boolean;
  /** A small "Keyinroq davom etaman" link under the button of a screen that is not the last (Part 3, lesson 6: after each card). */
  later?: boolean;
  /** Where that “later” link goes (default: the lesson's next link). Part 1.1, lesson 4: after the first part it goes to the home page. */
  laterHref?: string;
  /** Header counting: only the screens of the same group count their cards (lesson 4: “Savol 1/5” in each part). */
  cardGroup?: string;
  /** A grey “Mening javoblarim” button: the sheet with the student's 10 answers (Part 1.1). */
  myAnswers?: boolean;
  /** A secondary repeat action on the completion screen. */
  retry?: { label: string; screenId: string | ((ctx: LessonContext) => string); when: (ctx: LessonContext) => boolean };
  /** The black button goes back to an earlier screen (clearing its results) instead of on, while `when` holds (Part 1.2, 2.6 failed → 2.4c). */
  nextBack?: { screenId: string; when: (ctx: LessonContext) => boolean };
  /** Part 1.2: the answer map (4-SAVOL · 5-SAVOL · 6-SAVOL) under the top bar. */
  part12Map?: Part12MapState;
  /** Part 1.1: 1-SAVOL · 2-SAVOL · 3-SAVOL under the top bar. */
  part11Map?: Part11MapState;
  /**
   * The last screen's black button saves the pick of this choice (a `StartPart`) as where Home starts, then opens that
   * part's lesson 0 (Speakingga tanishtiruv, screen 9).
   */
  startChoice?: string;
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
  /**
   * Where the last screen's button goes when it depends on this student's lesson (it wins over the page's own `next`):
   * Part 2's last lesson opens the free scored test on the card the student just answered (14 Dec).
   */
  finishHref?: (ctx: LessonContext) => string | undefined;
  screens: Screen[];
  /** What the header counts when screens carry `card` keys ("Mavzu 2/4"); Part 1.1 lesson 3: "Tuzilma 1/5". */
  cardLabel?: string;
  /** About how long the lesson takes, shown beside the step counter ("Qadam 1/8 · ~3 daqiqa"). */
  minutes?: number;
  /** Messages appear faster (14 Dec, first lesson: students waited for each bubble, then tapped through without reading). */
  fastReveal?: boolean;
}

export const LESSONS_OF_PART = 9;
