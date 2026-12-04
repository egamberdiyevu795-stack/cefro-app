import type { IntroExam, Item, LessonContext } from "./types";

/*
 * Part 1.2 lessons (picture questions 4–6): the content pieces they share. Pure data and helpers, no React.
 * The Uzbek and English text is copied word for word from the approved spec ("CEFRO Part 1.2 lessons: all screens",
 * docs/lessons/part1-2-screens.html on the spec branch). Audio is the browser's voice until Umid sends recordings.
 * Everything a student does is checked for free in the browser (no AI calls) and kept as a short answer string next to
 * the existing lesson progress (no new tables).
 */

export type Part12Step =
  | "part-1-2-lesson-0"
  | "part-1-2-lesson-1"
  | "part-1-2-lesson-2"
  | "part-1-2-lesson-3"
  | "part-1-2-lesson-4"
  | "part-1-2-lesson-5"
  | "part-1-2-lesson-6";
/** The Part 1.2 lesson steps progress is kept for (lesson 7, the paid scored test, comes later). */
export const PART12_STEPS: readonly string[] = [
  "part-1-2-lesson-0",
  "part-1-2-lesson-1",
  "part-1-2-lesson-2",
  "part-1-2-lesson-3",
  "part-1-2-lesson-4",
  "part-1-2-lesson-5",
  "part-1-2-lesson-6",
  "part-1-2-lesson-7",
];

/* ───────────────────────── pictures ───────────────────────── */

export interface Part12Picture {
  src: string;
  alt: string;
}

/** The spec's picture pairs: A, B (lessons 1–3), C (lesson 4), D, E and G (lesson 6). F is kept for the later lesson 7. */
export type PairKey = "A" | "B" | "C" | "D" | "E" | "G";

/**
 * The app's existing Part 1.2 pictures (public/tasks/part1/, CEFRO's own illustrations; real photos replace them later).
 * Pair A is shown gym first, so the spec's model answer ("The first picture depicts … a spacious gym") matches it. Each
 * pair is shown in the spec's order ("supermarket vs open-air market": the supermarket first).
 * Pair G (reading a book vs watching TV) has no reading picture yet: the app's "board games or TV" pictures stand in.
 * TODO(pair G): needs a correct "reading a book" picture (the pair's first picture); until it exists no lesson uses pair G
 * (lesson 6's final test uses pair B instead, see FULL_TASKS.g).
 */
export const PAIRS: Record<PairKey, [Part12Picture, Part12Picture]> = {
  A: [
    {
      src: "/tasks/part1/indoor-gym.svg",
      alt: "Inside a bright gym: a row of running machines in front of big windows. A young woman in sports clothes with a towel round her neck stands next to one of them, holding a water bottle.",
    },
    {
      src: "/tasks/part1/outdoor-running.svg",
      alt: "Outdoors in the countryside: a young man in a red T-shirt and shorts runs along a winding path between green hills and trees on a sunny day.",
    },
  ],
  B: [
    {
      src: "/tasks/part1/plane-window.svg",
      alt: "Inside a plane: a woman sits in a window seat under the luggage lockers and looks out of a small round window at white clouds and the tip of the wing.",
    },
    {
      src: "/tasks/part1/train-window.svg",
      alt: "Inside a train: a young man sits at a small table with a cup of tea and looks out of a large window at green hills, trees and a river going past.",
    },
  ],
  C: [
    {
      src: "/tasks/part1/supermarket.svg",
      alt: "Inside a large supermarket: long shelves full of packets and bottles under bright ceiling lights. A man pushes a full shopping trolley along the aisle towards the checkouts.",
    },
    {
      src: "/tasks/part1/local-market.svg",
      alt: "An open-air market: a seller in an apron stands behind a wooden stall with boxes of tomatoes, apples and green vegetables under a striped awning. A woman with a cloth bag points at the fruit.",
    },
  ],
  D: [
    {
      src: "/tasks/part1/healthy-salad.svg",
      alt: "At home in a bright kitchen: a young woman sits at a table with a big bowl of fresh salad (green leaves, tomatoes, cucumber) and a glass of water. A plant stands on the table.",
    },
    {
      src: "/tasks/part1/fast-food.svg",
      alt: "In a fast-food café: three young friends sit side by side at a table with burgers, boxes of chips and big paper cups of drink with straws. One of them holds a burger.",
    },
  ],
  E: [
    {
      src: "/tasks/part1/home-laptop.svg",
      alt: "At home in his room: a young man sits alone at a desk with a laptop and headphones round his neck, next to a desk lamp and a mug. A bookshelf and a window are behind him.",
    },
    {
      src: "/tasks/part1/classroom-tablets.svg",
      alt: "In a classroom: two students sit at their desks in front of a green board, each working on a tablet. A wall clock hangs above the board.",
    },
  ],
  G: [
    {
      src: "/tasks/part1/board-game.svg",
      alt: "Three friends sit round a table playing a board game with coloured squares, small playing pieces and two dice. The friend in the middle raises a hand to throw the dice.",
    },
    {
      src: "/tasks/part1/tv-family.svg",
      alt: "In a living room, seen from behind: a mother, a father and a child sit on a sofa watching a big TV on the wall, which shows a picture of mountains. A lamp stands beside the TV.",
    },
  ],
};

export const Q4 = "What can you see in these pictures?";
export const RASM_SAVOLI = "rasm savoli (4-savol)";

/* ───────────────────────── words (lesson 2.1) ───────────────────────── */

export interface BetterWord {
  plain: string;
  better: string;
  /** "Tap to see it in a sentence" (English). */
  example: string;
}

export const BETTER_WORDS: readonly BetterWord[] = [
  { plain: "busy", better: "crowded", example: "The park is quite crowded at the weekend." },
  { plain: "big", better: "spacious", example: "They are working out in a spacious gym." },
  { plain: "quiet", better: "peaceful", example: "The countryside looks very peaceful." },
  { plain: "happy", better: "cheerful", example: "The children look cheerful." },
  { plain: "doing sport", better: "working out", example: "A group of young people are working out in a gym." },
  { plain: "looking at", better: "concentrating on", example: "They appear to be concentrating on their exercises." },
  { plain: "having fun", better: "enjoying themselves", example: "They seem to be enjoying themselves in the fresh air." },
];

export const PLACE_WORDS: readonly string[] = ["in the foreground", "in the background", "on the left", "on the right", "indoors", "outdoors"];

/* ───────────────────────── skeleton and patterns ───────────────────────── */

/**
 * Texts are written with `{{…}}` around the parts the student changes (the picture details or the answer's own
 * details); everything else is the skeleton or pattern. In a gaps text `{{…}}` is a grey gap chip (its Uzbek label).
 */
export const SKELETON_GAPS =
  "The first picture depicts {{kim + nima + qayerda}}. They appear to be {{qanday ko’rinadi}}. In contrast, the second picture shows {{kim + nima + qayerda}}, and they seem to be {{qanday ko’rinadi}}. The most striking difference is that {{farq}}, while {{farq}}.";

/** The skeleton's green score lines (lesson 2). */
export const SKELETON_GREEN = ["depicts", "appear to be", "In contrast", "seem to be", "The most striking difference is that", "while"];

/** Lesson 2.3: the skeleton at work on pair A. */
export const MODEL_A =
  "The first picture depicts {{a group of young people working out in a spacious gym}}. They appear to be {{concentrating on their exercises}}. In contrast, the second picture shows {{some people playing football in a park}}, and they seem to be {{enjoying themselves in the fresh air}}. The most striking difference is that {{the first sport is done indoors}}, while {{the second one is done outdoors}}.";

export type PatternKey = "sabab" | "tanlash" | "ozim";

export interface Pattern {
  key: PatternKey;
  /** The Uzbek type label. */
  label: string;
  gaps: string;
  green: string[];
  /** Lesson 3.3: the question on pair A and the model answer. */
  question: string;
  model: string;
  /** The words that open the pattern: heard = the right pattern (lesson 3.5). */
  opening: string;
}

export const PATTERNS: readonly Pattern[] = [
  {
    key: "sabab",
    label: "Sabab",
    gaps: "I believe the main reason is that {{…}}, which means that {{…}}. Another key reason is that {{…}}. For instance, {{…}}.",
    green: ["which means that", "Another key reason is that"],
    question: "Why do some people prefer doing sport indoors?",
    model:
      "I believe the main reason is that {{the weather doesn't matter in a gym}}, which means that {{people can train all year round}}. Another key reason is that {{gyms have special equipment}}. For instance, {{my brother goes to the gym every winter}}.",
    opening: "the main reason is",
  },
  {
    key: "tanlash",
    label: "Tanlash",
    gaps: "If I had to choose, I would definitely go for {{…}}, mainly because {{…}}. Although {{the other one}} has its benefits, {{…}}.",
    green: ["If I had to choose, I would", "Although", "has its benefits", "have their benefits"],
    question: "Do you prefer doing sport indoors or outdoors?",
    model: "If I had to choose, I would definitely go for {{outdoor sports}}, mainly because {{fresh air is good for my health}}. Although {{gyms}} have their benefits, {{I feel much more relaxed in a park}}.",
    opening: "if i had to choose",
  },
  {
    key: "ozim",
    label: "O’zingiz haqingizda",
    gaps: "The last time I {{…}} was {{when}}, when I {{…}}. To be honest, I found it {{quite enjoyable / rather tiring}}, because {{…}}.",
    green: ["To be honest, I found it"],
    question: "When did you last do sport outdoors?",
    model: "The last time I {{did sport outdoors}} was {{last weekend}}, when I {{played football with my friends}}. To be honest, I found it {{quite enjoyable}}, because {{I hadn't seen them for weeks}}.",
    opening: "the last time i",
  },
];

export const patternOf = (key: PatternKey): Pattern => PATTERNS.find((p) => p.key === key)!;

export interface Segment {
  text: string;
  /** A part the student changes (picture details, the answer's own details, or a gap chip). */
  slot: boolean;
}

/** `{{…}}` marked text as segments. */
export function segments(marked: string): Segment[] {
  return marked
    .split(/(\{\{[^}]*\}\})/)
    .filter((part) => part !== "")
    .map((part) => (part.startsWith("{{") ? { text: part.slice(2, -2), slot: true } : { text: part, slot: false }));
}

/** The text as spoken (marks removed). */
export const plainText = (marked: string): string => marked.replace(/\{\{([^}]*)\}\}/g, "$1");

/** The sentences of a marked text (for the per-sentence speech check of a round), still marked. */
export function markedSentences(marked: string): string[] {
  return marked.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [marked];
}

/* ───────────────────────── question types (lesson 3) ───────────────────────── */

export interface TypeQuestion {
  text: string;
  type: PatternKey;
}

export const TYPE_SET_1: readonly TypeQuestion[] = [
  { text: "Why do some people prefer living in the city?", type: "sabab" },
  { text: "Do you prefer tea or coffee?", type: "tanlash" },
  { text: "When did you last visit a museum?", type: "ozim" },
  { text: "What are the advantages of working from home?", type: "sabab" },
  { text: "Which is better for children: books or cartoons?", type: "tanlash" },
  { text: "How often do you cook at home?", type: "ozim" },
];

/** Set 2, with the key words in `**bold**` (the "Qanday taniymiz?" card's rule, highlighted in each example). */
export const TYPE_SET_2: readonly TypeQuestion[] = [
  { text: "What are the **benefits** of living in a village?", type: "sabab" },
  { text: "**Which** do you **prefer**: summer **or** winter?", type: "tanlash" },
  { text: "**How often** do you go to the cinema?", type: "ozim" },
  { text: "**Why** do many people learn English?", type: "sabab" },
  { text: "Do you **prefer** reading **or** listening to music?", type: "tanlash" },
  { text: "When did you **last** travel by train?", type: "ozim" },
];

/** Lesson 3.5: three new questions on pair A, one per type. */
export const SAY_QUESTIONS: readonly TypeQuestion[] = [
  { text: "What are the advantages of doing sport outdoors?", type: "sabab" },
  { text: "Which do you prefer: running or swimming?", type: "tanlash" },
  { text: "How often do you do sport?", type: "ozim" },
];

/* ───────────────────────── the pieces ───────────────────────── */

/** One Part 1.2 piece in a lesson screen (drawn by features/lesson-flow/Part12Pieces.tsx). */
export type Part12Piece =
  /** The two pictures, and under them the question being asked (`label` e.g. "rasm savoli (4-savol)"). */
  | { type: "pictures"; pair: PairKey; label?: string; question?: string }
  /** Lesson 0.1: the "MISOL" card (pair A and the two groups of questions). */
  | { type: "misol" }
  /** Small speaker buttons, one per English word or phrase (tap to hear it). */
  | { type: "phrases"; phrases: string[] }
  /** Lesson 2.1: "Oddiy → yaxshiroq" (speaker + tap to see it in a sentence) and "Joy so’zlari". */
  | { type: "better-words" }
  | { type: "place-words" }
  /** The skeleton or a pattern with grey gap chips; speaker buttons on the green phrases. */
  | { type: "gaps"; text: string; green: string[]; title?: string }
  /** A model answer: details as chips, the browser voice, speaker buttons on the green phrases. */
  | { type: "model"; text: string; green: string[]; seconds?: number }
  /** Lesson 2.5: the "Vaqt belgilari" card (time bar with marks at 0:15 and 0:30). */
  | { type: "time-marks" }
  /** Memorising rounds of a marked text (full → first letters → hidden; details stay visible). */
  | { type: "rounds"; text: string; rounds: Array<1 | 2 | 3>; stop?: boolean }
  /** Lesson 2.5: read the model answer against the clock (free check of "In contrast" by 0:20, "difference" by 0:35). */
  | { type: "timed-read" }
  /** Lesson 2.6: rasm savoli on a new pair (10 s prep, 45 s speaking), free check. */
  | { type: "picture-task"; pair: "A" | "B" }
  /** Lesson 3.2: tap the type (6 questions, a rule card and a second set if 3 or fewer were right). */
  | { type: "type-quiz" }
  /** Lesson 3.5: one qo’shimcha savol (tap the type, 5 s prep, 30 s speaking), free check. */
  | { type: "follow-up"; question: string; questionType: PatternKey }
  /** A grey "Skeletni ko’rish" in the chat (to compare with the notebook): the picture skeleton or the three patterns. */
  | { type: "peek"; what: "skeleton" | "patterns" }
  /**
   * Lessons 4 and 6: a whole Part 1.2 (three questions in a row, as in the exam), free check. `help`: lesson 4 and the
   * easy task show the time banners (easy: picture-word chips and the question type too), normal: banners and “So’zlar”,
   * final: nothing. The final test's result stands next to lesson 4's (`FullTaskBefore`).
   */
  | { type: "full-task"; task: FullTaskKey; help: FullTaskHelp; note?: string }
  /** Lesson 5: the exam-day rule cards; tapping one opens its sheet on the same screen. */
  | { type: "rules" };

export const piece = (p: Part12Piece, id = ""): Item => ({ kind: "p12", piece: p, id });

/** Is a Part 1.2 piece on this screen still waiting for the student (it holds the black button back)? */
export function part12Open(items: readonly Item[], ctx: LessonContext, revisit: boolean): boolean {
  return !revisit && items.some((item) => item.kind === "p12" && !!item.id && !ctx.answers[item.id]);
}

/* ───────────────────────── the answer map ───────────────────────── */

/** 4-SAVOL (0:45) · 5-SAVOL (0:30) · 6-SAVOL (0:30). Grey = not reached, blue = done or in progress. */
export type Part12MapState = [MapState12, MapState12, MapState12];
export type MapState12 = "done" | "progress" | undefined;

/* ───────────────────────── results (kept as short answer strings) ───────────────────────── */

/** Lesson 2.6: what the free check found. */
export interface PictureResult {
  both: boolean;
  skeleton: boolean;
  /** Better words heard (from the 2.1 list). */
  words: number;
  seconds: number;
  peeks: number;
  /** When "In contrast" was heard (seconds), if it was. */
  contrastAt: number | null;
}

export const encodePicture = (r: PictureResult): string =>
  `b${+r.both}-k${+r.skeleton}-w${r.words}-t${Math.round(r.seconds)}-p${r.peeks}-c${r.contrastAt === null ? "x" : Math.round(r.contrastAt)}`;

export function decodePicture(v: string | undefined): PictureResult | null {
  const m = /^b([01])-k([01])-w(\d+)-t(\d+)-p(\d+)-c(\d+|x)$/.exec(v ?? "");
  if (!m) return null;
  return { both: m[1] === "1", skeleton: m[2] === "1", words: +m[3], seconds: +m[4], peeks: +m[5], contrastAt: m[6] === "x" ? null : +m[6] };
}

/** Lesson 3.5: one follow-up answer's free check. */
export interface FollowUpResult {
  pattern: boolean;
  first: boolean;
  seconds: number;
  peeks: number;
}

export const encodeFollowUp = (r: FollowUpResult): string => `q${+r.pattern}-a${+r.first}-t${Math.round(r.seconds)}-p${r.peeks}`;

export function decodeFollowUp(v: string | undefined): FollowUpResult | null {
  const m = /^q([01])-a([01])-t(\d+)-p(\d+)$/.exec(v ?? "");
  return m ? { pattern: m[1] === "1", first: m[2] === "1", seconds: +m[3], peeks: +m[4] } : null;
}

/** Lesson 2.5: "In contrast" by 0:20 and "difference" by 0:35 (the 2.6 hint says start it at 0:30; the check allows until 0:35). */
export const encodeTimedRead = (contrast: boolean, difference: boolean): string => `c${+contrast}-d${+difference}`;
export function decodeTimedRead(v: string | undefined): { contrast: boolean; difference: boolean } | null {
  const m = /^c([01])-d([01])$/.exec(v ?? "");
  return m ? { contrast: m[1] === "1", difference: m[2] === "1" } : null;
}

/** Lesson 3.2: right answers in set 1, and in set 2 when it was needed. */
export const encodeQuiz = (set1: number, set2: number | null): string => `s${set1}-${set2 === null ? "x" : set2}`;
export function decodeQuiz(v: string | undefined): { set1: number; set2: number | null } | null {
  const m = /^s(\d)-(\d|x)$/.exec(v ?? "");
  return m ? { set1: +m[1], set2: m[2] === "x" ? null : +m[2] } : null;
}

/* ───────────────────────── free checks (pure) ───────────────────────── */

const norm = (text: string): string =>
  ` ${text
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^\p{L}\p{N}'\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ")} `;

/** Was this word or phrase said (as whole words)? */
export const said = (heard: string, phrase: string): boolean => norm(heard).includes(norm(phrase));

/** Lesson 2.6 (and later rasm savoli checks): both pictures, the skeleton, and the better words, from what was heard. */
export function checkPicture(heard: string): { both: boolean; skeleton: boolean; words: number } {
  const both = said(heard, "first") && said(heard, "second");
  const skeleton = (said(heard, "appear to be") || said(heard, "appears to be") || said(heard, "seem to be") || said(heard, "seems to be")) && said(heard, "in contrast") && said(heard, "difference");
  const words = BETTER_WORDS.filter((w) => said(heard, w.better)).length;
  return { both, skeleton, words };
}

/** The 2.6 milestone: both pictures and the skeleton were there. */
export const pictureTaskPassed = (ctx: LessonContext, id: string): boolean => {
  const r = decodePicture(ctx.answers[id]);
  return !!r && r.both && r.skeleton;
};

/** The 3.6 milestone: 2 or 3 questions had the right pattern and the answer in the first sentence. */
export const followUpsPassed = (ctx: LessonContext, ids: readonly string[]): boolean =>
  ids.filter((id) => {
    const r = decodeFollowUp(ctx.answers[id]);
    return !!r && r.pattern && r.first;
  }).length >= 2;

/* ───────────────────────── lessons 4–6: a whole Part 1.2 ───────────────────────── */

export interface FollowQuestion {
  text: string;
  type: PatternKey;
  /** How the question starts (the 3.1 card's way of naming it), for the “Boshqa qolip kerak edi” hint. */
  short: string;
  /** “What are the advantages / benefits of…?”: a sabab question answered with “One clear advantage is that…”. */
  afzallik?: true;
}

export type FullTaskKey = "c" | "d" | "e" | "g";
export type FullTaskHelp = "lesson4" | "easy" | "normal" | "final";

export interface FullTask {
  key: FullTaskKey;
  pair: PairKey;
  q5: FollowQuestion;
  q6: FollowQuestion;
}

/** Lesson 4 (pair C) and lesson 6's three tasks (D easy, E normal, G the final test). */
export const FULL_TASKS: Record<FullTaskKey, FullTask> = {
  c: {
    key: "c",
    pair: "C",
    q5: { text: "Why do some people prefer shopping at a supermarket?", type: "sabab", short: "Why do some people prefer…?" },
    q6: { text: "Which do you prefer: a supermarket or an open-air market?", type: "tanlash", short: "Which do you prefer…?" },
  },
  d: {
    key: "d",
    pair: "D",
    q5: { text: "Why do many people try to eat healthy food?", type: "sabab", short: "Why do many people…?" },
    q6: { text: "When did you last eat fast food?", type: "ozim", short: "When did you last…?" },
  },
  e: {
    key: "e",
    pair: "E",
    q5: { text: "What are the advantages of online learning?", type: "sabab", short: "What are the advantages of…?", afzallik: true },
    q6: { text: "Do you prefer studying online or in a classroom?", type: "tanlash", short: "Do you prefer…?" },
  },
  // TODO(pair G): the final test was written for pair G (reading a book vs watching TV, "What are the benefits of reading
  // books?" / "Which do you prefer in your free time: reading or watching TV?"). Pair G still lacks its "reading a book"
  // picture, so the final test uses pair B (plane vs train) with two new questions until that picture exists.
  g: {
    key: "g",
    pair: "B",
    q5: { text: "What are the benefits of travelling by train?", type: "sabab", short: "What are the benefits of…?", afzallik: true },
    q6: { text: "Which do you prefer: travelling by plane or by train?", type: "tanlash", short: "Which do you prefer…?" },
  },
};

/** The free check of one whole Part 1.2 answer (lessons 4 and 6). */
export interface FullResult {
  pic: {
    both: boolean;
    skeleton: boolean;
    /** Better words heard (the 2.1 list). */
    words: number;
    seconds: number;
    /** “In contrast” by 0:20 (“Ikkinchi rasmga o’z vaqtida o’tdingiz”). */
    onTime: boolean;
    /** “difference” heard (“Farq aytildi”). */
    difference: boolean;
  };
  f5: { pattern: boolean; first: boolean; seconds: number };
  f6: { pattern: boolean; first: boolean; seconds: number };
  /** “Skeletni ko’rish” taps during the task. */
  peeks: number;
}

export const encodeFull = (r: FullResult): string =>
  `b${+r.pic.both}k${+r.pic.skeleton}w${r.pic.words}t${Math.round(r.pic.seconds)}o${+r.pic.onTime}d${+r.pic.difference}` +
  `-q${+r.f5.pattern}a${+r.f5.first}t${Math.round(r.f5.seconds)}-q${+r.f6.pattern}a${+r.f6.first}t${Math.round(r.f6.seconds)}-p${r.peeks}`;

export function decodeFull(v: string | undefined): FullResult | null {
  const m = /^b([01])k([01])w(\d+)t(\d+)o([01])d([01])-q([01])a([01])t(\d+)-q([01])a([01])t(\d+)-p(\d+)$/.exec(v ?? "");
  if (!m) return null;
  return {
    pic: { both: m[1] === "1", skeleton: m[2] === "1", words: +m[3], seconds: +m[4], onTime: m[5] === "1", difference: m[6] === "1" },
    f5: { pattern: m[7] === "1", first: m[8] === "1", seconds: +m[9] },
    f6: { pattern: m[10] === "1", first: m[11] === "1", seconds: +m[12] },
    peeks: +m[13],
  };
}

/** Answer ids: lesson 4's whole answer, and lesson 6's three tasks. */
export const LESSON4_TASK_ID = "p12-4-task";
/** Lesson 7 (the free self-check): the final task's answer id. */
export const LESSON7_SELF_ID = "p12-7-final";
export const LESSON6_TASK_IDS = { easy: "p12-6-easy", normal: "p12-6-normal", final: "p12-6-final" } as const;

/** Lesson 4's whole answer, as lesson 6 reads it (kept with the finished lesson in this browser). */
export const lesson4Result = (ctx: Pick<LessonContext, "finished">): FullResult | null => decodeFull(ctx.finished?.["part-1-2-lesson-4"]?.[LESSON4_TASK_ID]);

/** Each kind of qo’shimcha savol, as the “Boshqa qolip kerak edi” hint names it, and the words that open its answer. */
type FollowKind = PatternKey | "afzallik";
const FOLLOW_KINDS: Record<FollowKind, { label: string; opener: string }> = {
  sabab: { label: "bu sabab haqidagi savol", opener: "I believe the main reason is that…" },
  tanlash: { label: "bu tanlash haqidagi savol", opener: "If I had to choose, I would definitely go for…" },
  ozim: { label: "bu o’zingiz haqingizdagi savol", opener: "The last time I…" },
  afzallik: { label: "bu afzallik haqidagi savol", opener: "One clear advantage is that…" },
};

/** The afzallik frame's opening words (heard = the right pattern, as is the sabab opening). */
export const AFZALLIK_OPENING = "one clear advantage is";

/** The openings that count as the right pattern for this question. */
export const followOpenings = (q: FollowQuestion): string[] => (q.afzallik ? [AFZALLIK_OPENING, patternOf(q.type).opening] : [patternOf(q.type).opening]);

const followHint = (q: FollowQuestion): string => {
  const k = FOLLOW_KINDS[q.afzallik ? "afzallik" : q.type];
  return `“${q.short}” — ${k.label}: “${k.opener}”`;
};

export interface FullHint {
  title: string;
  text: string;
}

/** 4.3's foldable hints, for what this answer shows (every “!” gets its hint). */
export function fullHints(r: FullResult, task: FullTask): FullHint[] {
  const hints: FullHint[] = [];
  if (r.pic.seconds >= 45 || r.f5.seconds >= 30 || r.f6.seconds >= 30)
    hints.push({ title: "Vaqt tugadi", text: "Birinchi gapda savolga javob bering, keyin tushuntiring. Vaqt kam bo’lsa, “For instance” gapini tashlab keting." });
  if (!r.pic.both) hints.push({ title: "Faqat bitta rasm", text: "Rasm savolida ikkala rasmni ham ayting: birinchisini to’liq, keyin “In contrast, the second picture shows…”" });
  for (const [q, f] of [[task.q5, r.f5], [task.q6, r.f6]] as const)
    if (!f.pattern) hints.push({ title: "Boshqa qolip kerak edi", text: followHint(q) });
  if (r.f5.seconds < 15 || r.f6.seconds < 15)
    hints.push({ title: "Javob biroz qisqa", text: "Qolipdagi ikkinchi gapni ham ayting: “Another key reason is that…” yoki “Although…”" });
  return hints;
}

/** The “To’g’ri qolip” and “Birinchi gapda javob” counts (of the two qo’shimcha savollar). */
export const patternCount = (r: FullResult): number => +r.f5.pattern + +r.f6.pattern;
export const firstCount = (r: FullResult): number => +r.f5.first + +r.f6.first;

/**
 * The 6.4 milestone: every row of the final test is ✓ or better than in lesson 4. A row's ✓: both pictures; 2 / 2 right
 * patterns and answers in the first sentence; at least 2 better words; no look at the skeleton; on time to the second
 * picture and the difference said. Without lesson 4 (1-day plan) every row must be ✓.
 */
export function finalPassed(final: FullResult | null, before: FullResult | null): boolean {
  if (!final) return false;
  const rows = [
    final.pic.both,
    patternCount(final) === 2 || (!!before && patternCount(final) > patternCount(before)),
    firstCount(final) === 2 || (!!before && firstCount(final) > firstCount(before)),
    final.pic.words >= 2 || (!!before && final.pic.words > before.pic.words),
    final.peeks === 0 || (!!before && final.peeks < before.peeks),
    final.pic.onTime,
    final.pic.difference,
  ];
  return rows.every(Boolean);
}

/* ───────────────────────── lesson 5: exam-day rules ───────────────────────── */

export interface Part12Rule {
  id: string;
  /** Holat: the card's title. */
  title: string;
  /** Nima qilasiz: the fix, as a message. */
  fix: string;
  /** The exact English words (speaker button and “Mashq: gapni ayting”); null when the rule has none. */
  words: string | null;
  /** Oqibati: the amber line; null where the spec has “—”. */
  consequence: string | null;
  /** “Misolni tinglash”: the example plays under these pictures and this question. */
  example?: { pair: PairKey; label: string; question: string };
}

const ON_C_Q4 = { pair: "C", label: RASM_SAVOLI, question: Q4 } as const;
const ON_C_Q5 = { pair: "C", label: "5-savol", question: FULL_TASKS.c.q5.text } as const;

/** Lesson 5.1 (approved, 1 Dec): what to do on exam day, whatever happens. Same rule cards and sheet as Parts 2 and 3. */
export const PART12_RULES: readonly Part12Rule[] = [
  {
    id: "contrast",
    title: "Rasm savoli: 0:15 va hali birinchi rasmdasiz",
    fix: "Gapingizni tugating: “In contrast, the second picture shows…”",
    words: "In contrast, the second picture shows…",
    consequence: "Faqat bitta rasm → to’liq bo’lmagan javob",
    example: ON_C_Q4,
  },
  {
    id: "difference",
    title: "Rasm savoli: 0:30 va farq hali aytilmagan",
    fix: "Darhol: “The most striking difference is that…”",
    words: "The most striking difference is that…",
    consequence: null,
    example: ON_C_Q4,
  },
  {
    id: "finish",
    title: "Qo’shimcha savol: 0:20 va hali gapiryapsiz",
    fix: "Oxirgi gapingizni ayting, “For instance” ni tashlab keting",
    words: null,
    consequence: null,
  },
  {
    id: "cut",
    title: "Qo’shimcha savolda vaqt gap o’rtasida tugadi",
    fix: "Xavotir olmang: birinchi gapingiz savolga javob bo’lsa (masalan, “I believe the main reason is that trains are cheaper”), javob hisoblanadi. Shuning uchun javobni doim birinchi gapda ayting.",
    words: "I believe the main reason is that trains are cheaper",
    consequence: "Uch savoldan biriga umuman javob berilmasa: 5 balldan maksimal 3 ball",
    example: { pair: "B", label: "6-savol", question: "Why do some people prefer travelling by train?" },
  },
  {
    id: "unsure",
    title: "Rasmda nima borligini aniq bilmaysiz",
    fix: "Ishonchingiz komil narsani ayting va “appear to be” / “seem to be” ishlating",
    words: "appear to be / seem to be",
    consequence: null,
    example: ON_C_Q4,
  },
  {
    id: "type",
    title: "Savol turini taniy olmadingiz",
    fix: "Sabab qolipini ishlating: “I believe the main reason is that…”",
    words: "I believe the main reason is that…",
    consequence: null,
    example: ON_C_Q5,
  },
  {
    id: "unclear",
    title: "Savolni to’liq tushunmadingiz",
    fix: "Tushungan qismingizga javob bering; jim turmang",
    words: null,
    consequence: "Jimlik = javob yo’q",
  },
  {
    id: "forgot",
    title: "Yodlagan gaplar esga kelmasa",
    fix: "Ularni so’zma-so’z eslashga urinmang: mazmunini o’z so’zlaringiz bilan ayting. Masalan: “The first picture shows… The second picture shows… The main difference is…”",
    words: "The first picture shows… The second picture shows… The main difference is…",
    consequence: "Uzoq jimlik → ravonlik pasayadi",
    example: ON_C_Q4,
  },
  {
    id: "grammar",
    title: "Grammatik xato qildingiz",
    fix: "Davom eting, qayta-qayta tuzatmang",
    words: null,
    consequence: "Ko’p tuzatish → ravonlik pasayadi, vaqt ketadi",
  },
  {
    id: "prep",
    title: "Tayyorlanish soniyalari",
    fix: "Yozish mumkin emas. Rasm savoli: har rasmdan bitta asosiy narsa tanlang. Qo’shimcha savollar: savol turini aniqlang",
    words: null,
    consequence: null,
  },
  {
    id: "early",
    title: "Erta tugatdingiz",
    fix: "“For instance, …” bilan bitta misol qo’shing",
    words: "For instance, …",
    consequence: null,
    example: ON_C_Q5,
  },
];

/* ───────────────────────── lesson 0: who skips it ───────────────────────── */

/**
 * Lesson 0 is shown once, and skipped for 1-day plans (the exam is today or tomorrow) and returning students (already
 * in the Part 1.2 lessons: a later lesson started or finished). Once lesson 0 is finished it opens again from the map.
 */
export function skipsPart12Intro(exam: IntroExam, progress: { done: Record<string, unknown>; resume: Record<string, unknown> } | undefined): boolean {
  if (progress?.done["part-1-2-lesson-0"]) return false;
  if (exam.kind === "today" || exam.kind === "tomorrow") return true;
  return PART12_STEPS.slice(1).some((step) => !!progress?.done[step] || !!progress?.resume[step]);
}
