import type { Item, LessonContext } from "./types";

/*
 * Part 1.2 lessons (picture questions 4–6): the content pieces they share. Pure data and helpers, no React.
 * The Uzbek and English text is copied word for word from the approved spec ("CEFRO Part 1.2 lessons: all screens",
 * docs/lessons/part1-2-screens.html on the spec branch). Audio is the browser's voice until Umid sends recordings.
 * Everything a student does is checked for free in the browser (no AI calls) and kept as a short answer string next to
 * the existing lesson progress (no new tables).
 */

export type Part12Step = "part-1-2-lesson-0" | "part-1-2-lesson-1" | "part-1-2-lesson-2" | "part-1-2-lesson-3";
/** The Part 1.2 lesson steps progress is kept for (lessons 4–6 are added with them). */
export const PART12_STEPS: readonly string[] = ["part-1-2-lesson-0", "part-1-2-lesson-1", "part-1-2-lesson-2", "part-1-2-lesson-3"];

/* ───────────────────────── pictures ───────────────────────── */

export interface Part12Picture {
  src: string;
  alt: string;
}

/**
 * The app's existing Part 1.2 pictures (public/tasks/part1/, CEFRO's own illustrations; real photos replace them later).
 * Pair A is shown gym first, so the spec's model answer ("The first picture depicts … a spacious gym") matches it.
 */
export const PAIRS: Record<"A" | "B", [Part12Picture, Part12Picture]> = {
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
  | { type: "pictures"; pair: "A" | "B"; label?: string; question?: string }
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
  | { type: "peek"; what: "skeleton" | "patterns" };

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

/** Lesson 2.5: "In contrast" by 0:20 and "difference" by 0:35. */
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
