import { OWNER_PHOTOS } from "@/content/speaking/part1/photos";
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
/** The Part 1.2 lesson steps progress is kept for, in course order (v2, 28 Dec: part-1-2-lesson-7, the free AI test, comes after lesson 4). */
export const PART12_STEPS: readonly string[] = [
  "part-1-2-lesson-0",
  "part-1-2-lesson-1",
  "part-1-2-lesson-2",
  "part-1-2-lesson-3",
  "part-1-2-lesson-4",
  "part-1-2-lesson-7",
  "part-1-2-lesson-5",
  "part-1-2-lesson-6",
];

/* ───────────────────────── pictures ───────────────────────── */

export interface Part12Picture {
  src: string;
  alt: string;
  width: number;
  height: number;
}

/**
 * The picture pairs: A, B (lessons 1–3), C (lesson 4), D, E and G (lesson 6), F (lesson 7: car vs public transport, the
 * owner's photos), and H, I, J (2 Dec rework: new CEFRO illustrations for the 2.6 task and the two examples in 2.3).
 */
export type PairKey = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J";

const svg = (file: string, alt: string): Part12Picture => ({ src: `/tasks/part1/${file}`, alt, width: 480, height: 360 });
const photo = (key: keyof typeof OWNER_PHOTOS): Part12Picture => {
  const { src, alt, width, height } = OWNER_PHOTOS[key];
  return { src, alt, width, height };
};

/**
 * The Part 1.2 pictures (public/tasks/part1/). B, C, D, E and G are the owner's photos (2026-12-05, listed in
 * public/tasks/README.md); A has no photo yet and keeps CEFRO's own illustrations.
 * Pair A is shown gym first, so the spec's model answer ("The first picture depicts … a spacious gym") matches it. Each
 * pair is shown in the spec's order ("supermarket vs open-air market": the supermarket first; "reading a book vs watching
 * TV": the book first).
 */
export const PAIRS: Record<PairKey, [Part12Picture, Part12Picture]> = {
  A: [
    svg(
      "indoor-gym.svg",
      "Inside a bright gym: a row of running machines in front of big windows. A young woman in sports clothes with a towel round her neck stands next to one of them, holding a water bottle.",
    ),
    svg(
      "outdoor-running.svg",
      "Outdoors in the countryside: a young man in a red T-shirt and shorts runs along a winding path between green hills and trees on a sunny day.",
    ),
  ],
  B: [
    photo("plane"),
    photo("train"),
  ],
  C: [
    photo("supermarket"),
    photo("market"),
  ],
  D: [
    photo("cooking"),
    photo("fastFood"),
  ],
  E: [
    photo("online"),
    photo("classroom"),
  ],
  F: [
    photo("car"),
    photo("bus"),
  ],
  G: [
    photo("reading"),
    photo("tv"),
  ],
  H: [
    svg("park-football.svg", "In a green park on a sunny day: four children in colourful shirts play football on the grass. One boy is about to kick the ball, the others run towards it, and trees and a bench stand behind them."),
    svg("room-video-games.svg", "In a dim bedroom: a boy sits alone on the floor in front of a TV, holding a game controller. The screen glows blue, and there are a bed, a desk and a closed window with the curtains drawn."),
  ],
  I: [
    svg("city-street.svg", "A crowded street in a big city: people in coats walk fast along the pavement between tall buildings, and cars and a bus drive past with the traffic lights on red."),
    svg("village-bench.svg", "A quiet village street: an old man with a walking stick sits on a wooden bench in front of a small house with a garden. A few hens walk on the dirt road and there are green hills behind."),
  ],
  J: [
    svg("office-laptop.svg", "A modern open-plan office: a man in a shirt works on a laptop at a desk, concentrating, while two colleagues talk at the next desk behind a glass wall."),
    svg("sofa-laptop.svg", "A cosy living room: a woman sits on a sofa with a laptop on her knees and a cup of tea on the small table next to her. There are a plant and a bookshelf behind her."),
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

/** The words asked one by one in lesson 2.1 (20 Dec: 4 of the 7); the card shows all seven at the end. */
export const BETTER_WORDS_TASK: readonly BetterWord[] = BETTER_WORDS.filter((w) => ["spacious", "working out", "enjoying themselves", "peaceful"].includes(w.better));

export const PLACE_WORDS: readonly string[] = ["in the foreground", "in the background", "on the left", "on the right", "indoors", "outdoors"];

/* ───────────────────────── skeleton and patterns ───────────────────────── */

/**
 * Texts are written with `{{…}}` around the parts the student changes (the picture details or the answer's own
 * details); everything else is the skeleton or pattern. In a gaps text `{{…}}` is a grey gap chip (its Uzbek label).
 */
export const SKELETON_GAPS =
  "The first picture depicts {{kim + nima + qayerda}}. They appear to be {{qanday ko’rinadi}}. In contrast, the second picture shows {{kim + nima + qayerda}}, and they seem to be {{qanday ko’rinadi}}. The most striking difference is that {{farq}}, while {{farq}}.";

/** The skeleton's green score lines (lesson 2). */
export const SKELETON_GREEN = ["depicts", "appear to be", "In contrast", "seem to be", "The most striking difference is that", "which", "while"];

/** A key phrase's Uzbek meaning, shown when the phrase is tapped (tap-to-see glosses, A.2). `phrases` are its spellings in the texts. */
export interface Gloss {
  phrases: string[];
  uz: string;
}

export const SKELETON_GLOSSES: readonly Gloss[] = [
  { phrases: ["depicts"], uz: "tasvirlaydi" },
  { phrases: ["appear to be", "appears to be", "seem to be", "seems to be"], uz: "… ko’rinadi, …ga o’xshaydi" },
  { phrases: ["In contrast"], uz: "bundan farqli o’laroq" },
  { phrases: ["The most striking difference is that"], uz: "eng ko’zga tashlanadigan farq shundaki" },
  { phrases: ["which"], uz: "bu esa" },
  { phrases: ["while"], uz: "… esa" },
];

/** The folded "O’zbekcha" row under the skeleton card (A.3). Never shown in memorise rounds or speaking tasks. */
export const SKELETON_UZ =
  "Birinchi rasmda […] tasvirlangan. Ular […] ko’rinadi. Bundan farqli o’laroq, ikkinchi rasmda […] ko’rsatilgan va ular […] ko’rinadi. Eng ko’zga tashlanadigan farq shundaki, [farq A], bu esa […], [farq B] esa […].";

/** Lesson 2.3: the skeleton at work on pair A. */
export const MODEL_A =
  "The first picture depicts {{a young woman standing next to a running machine in a spacious gym}}. She appears to be {{taking a short break after her workout}}. In contrast, the second picture shows {{a young man running along a path in the countryside}}, and he seems to be {{enjoying the fresh air}}. The most striking difference is that {{the woman is training indoors}}, which {{is possible in any weather}}, while {{the man is exercising outdoors}}.";

/** One example after a structure (A.4): shown one at a time under its pictures (if any) and question. */
export interface StructureExample {
  pair?: PairKey;
  label?: string;
  question: string;
  text: string;
}

/** Lesson 2.3: the skeleton on two more pairs (I, J). */
export const SKELETON_EXAMPLES: readonly StructureExample[] = [
  {
    pair: "I",
    label: RASM_SAVOLI,
    question: Q4,
    text: "The first picture depicts {{a crowded street in a big city}}. The people appear to be {{in a hurry}}. In contrast, the second picture shows {{a small village}}, and the people there seem to be {{quite relaxed}}. The most striking difference is that {{the city is noisy and busy}}, which {{can be stressful}}, while {{the village is peaceful}}.",
  },
  {
    pair: "J",
    label: RASM_SAVOLI,
    question: Q4,
    text: "The first picture depicts {{a man working on a laptop in a modern office}}. He appears to be {{concentrating on his work}}. In contrast, the second picture shows {{a woman working from home}}, and she seems to be {{comfortable on her sofa}}. The most striking difference is that {{the man works with colleagues}}, which {{helps him share ideas}}, while {{the woman works alone}}.",
  },
];

export type PatternKey = "sabab" | "tanlash" | "ozim";

/** One structure card of a pattern (the "O’zingiz haqingizda" type has two: "When did you last…?" and "How often…?"). */
export interface PatternStructure {
  /** Which kind of question it is for, when a type has more than one. */
  opener?: string;
  gaps: string;
  green: string[];
  glosses: Gloss[];
  /** The folded "O’zbekcha" row. */
  uz: string;
}

export interface Pattern {
  key: PatternKey;
  /** The Uzbek type label. */
  label: string;
  structures: PatternStructure[];
  /** All the green phrases of every structure of the type (for the model answer). */
  green: string[];
  glosses: Gloss[];
  /** Lesson 3.3: the question on pair A and the model answer. */
  question: string;
  model: string;
  /** Lesson 3.3: one more example (one at a time, "Keyingi misol"). */
  example: StructureExample;
  /** The words that open the pattern (the first of the openings that count, lesson 3.5). */
  opening: string;
}

const unite = <T>(lists: T[][]): T[] => [...new Set(lists.flat())];
const dedupeGlosses = (list: Gloss[]): Gloss[] => list.filter((g, i) => list.findIndex((o) => o.uz === g.uz) === i);

const SABAB_STRUCTURES: PatternStructure[] = [
  {
    gaps: "I believe the main reason is that {{asosiy sabab}}, which means that {{natija}}. For instance, {{misol}}.",
    green: ["which means that", "For instance"],
    glosses: [
      { phrases: ["which means that"], uz: "bu esa … degani" },
      { phrases: ["For instance"], uz: "masalan" },
    ],
    uz: "Menimcha, asosiy sabab shundaki, […], bu esa […] degani. Masalan, […].",
  },
];

const TANLASH_STRUCTURES: PatternStructure[] = [
  {
    gaps: "I prefer {{X}}, mainly because {{sabab}}, although {{Y}} is also good for {{nima}}.",
    green: ["mainly because", "although"],
    glosses: [
      { phrases: ["mainly because"], uz: "asosan … uchun" },
      { phrases: ["although"], uz: "garchi … bo’lsa-da" },
    ],
    uz: "Men […]ni afzal ko’raman, asosan […] uchun, garchi […] ham […] uchun yaxshi bo’lsa-da.",
  },
];

const OZIM_STRUCTURES: PatternStructure[] = [
  {
    opener: "When did you last…?",
    gaps: "The last time I {{…}} was {{qachon}}, when I {{…}}. To be honest, I found it {{quite enjoyable / rather tiring}}, because {{…}}.",
    green: ["The last time I", "To be honest, I found it"],
    glosses: [
      { phrases: ["The last time I"], uz: "oxirgi marta men" },
      { phrases: ["To be honest, I found it", "To be honest, I find it"], uz: "rostini aytsam, bu menga …" },
    ],
    uz: "Oxirgi marta […] [qachon] bo’lgan edi, o’shanda men […]. Rostini aytsam, bu menga [juda yoqdi / ancha charchatdi], chunki […].",
  },
  {
    opener: "How often…?",
    gaps: "I {{…}} about {{twice a week}}, mainly because {{…}}. To be honest, I find it {{quite enjoyable}}, because {{…}}.",
    green: ["mainly because", "To be honest, I find it"],
    glosses: [
      { phrases: ["mainly because"], uz: "asosan … uchun" },
      { phrases: ["To be honest, I found it", "To be honest, I find it"], uz: "rostini aytsam, bu menga …" },
    ],
    uz: "Men […]ni taxminan [haftada ikki marta] qilaman, asosan […] uchun. Rostini aytsam, bu menga [yoqadi], chunki […].",
  },
];

export const PATTERNS: readonly Pattern[] = [
  {
    key: "sabab",
    label: "Sabab",
    structures: SABAB_STRUCTURES,
    green: unite(SABAB_STRUCTURES.map((x) => x.green)),
    glosses: SABAB_STRUCTURES.flatMap((x) => x.glosses),
    question: "Why do some people prefer doing sport indoors?",
    model:
      "I believe the main reason is that {{the weather doesn't matter in a gym}}, which means that {{people can train all year round}}. For instance, {{my brother goes to the gym every winter}}.",
    example: {
      question: "Why do some people prefer living in a big city?",
      text: "I believe the main reason is that {{big cities have more jobs}}, which means that {{young people can build a career faster}}. For instance, {{many of my friends moved to Tashkent after university}}.",
    },
    opening: "the main reason is",
  },
  {
    key: "tanlash",
    label: "Tanlash",
    structures: TANLASH_STRUCTURES,
    green: unite(TANLASH_STRUCTURES.map((x) => x.green)),
    glosses: TANLASH_STRUCTURES.flatMap((x) => x.glosses),
    question: "Do you prefer doing sport indoors or outdoors?",
    model: "I prefer {{outdoor sports}}, mainly because {{fresh air is good for my health}}, although {{gyms}} are also good for {{training in winter}}.",
    example: {
      question: "Do you prefer summer or winter?",
      text: "I prefer {{summer}}, mainly because {{I can spend more time outside}}, although {{winter}} is also good for {{staying at home with my family}}.",
    },
    opening: "i prefer",
  },
  {
    key: "ozim",
    label: "O’zingiz haqingizda",
    structures: OZIM_STRUCTURES,
    green: unite(OZIM_STRUCTURES.map((x) => x.green)),
    glosses: dedupeGlosses(OZIM_STRUCTURES.flatMap((x) => x.glosses)),
    question: "When did you last do sport outdoors?",
    model: "The last time I {{did sport outdoors}} was {{last weekend}}, when I {{played football with my friends}}. To be honest, I found it {{quite enjoyable}}, because {{I hadn't seen them for weeks}}.",
    example: {
      question: "How often do you go to the cinema?",
      text: "I {{go to the cinema}} about {{once a month}}, mainly because {{tickets are quite expensive}}. To be honest, I find it {{really relaxing}}, because {{I can forget about my studies for two hours}}.",
    },
    opening: "the last time i",
  },
];

/** The openings that count as the right pattern for each type (lesson 3.5; heard = the right pattern). */
export const OPENINGS_BY_TYPE: Record<PatternKey, string[]> = {
  sabab: ["the main reason is", "the main advantage is", "the main benefit is"],
  tanlash: ["i prefer"],
  ozim: ["the last time i"],
};

/** "How often…?" has no fixed opening: a frequency phrase in the first sentence is the pattern. */
export const FREQUENCY_PHRASES: string[] = ["a week", "a month", "a year", "every day", "times a", "once", "twice"];

export const isHowOften = (question: string): boolean => /^how often\b/i.test(question.trim());

/** What to listen for in the answer to this question (lesson 3.5, 4 and 6). */
export const openingsFor = (question: string, type: PatternKey): string[] => (type === "ozim" && isHowOften(question) ? FREQUENCY_PHRASES : OPENINGS_BY_TYPE[type]);

/** Everything a qo’shimcha savol's recognition watches for (when each phrase was first heard). */
export const FOLLOW_WATCH: string[] = [...new Set([...Object.values(OPENINGS_BY_TYPE).flat(), ...FREQUENCY_PHRASES])];

/** The free check of one qo’shimcha savol answer: the right pattern, and the answer in the first sentence. Pure. */
export function checkFollow(heard: string, at: Record<string, number>, question: string, type: PatternKey): { pattern: boolean; first: boolean } {
  const openings = openingsFor(question, type);
  const firstAt = Math.min(...openings.map((o) => at[o] ?? Infinity));
  if (type === "ozim" && isHowOften(question)) {
    // The frequency phrase has to be in the first sentence (about the first 8 seconds): that is the pattern and the answer.
    const ok = firstAt <= 8;
    return { pattern: ok, first: ok };
  }
  return { pattern: openings.some((o) => said(heard, o)), first: firstAt <= 5 };
}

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

/** Lesson 6, "Tezkor savollar": six qo’shimcha savollar, two of each type. */
export interface DrillQuestion extends TypeQuestion {
  text: string;
}
export const DRILL_QUESTIONS: readonly DrillQuestion[] = [
  { text: "Why do some people prefer travelling alone?", type: "sabab" },
  { text: "Which do you prefer: the mountains or the sea?", type: "tanlash" },
  { text: "When did you last go to a wedding?", type: "ozim" },
  { text: "What are the advantages of having a pet?", type: "sabab" },
  { text: "Do you prefer walking or taking a bus?", type: "tanlash" },
  { text: "How often do you visit your relatives?", type: "ozim" },
];
export const DRILL_ID = "p12-6-drill";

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
  /** Lesson 2.1: one plain word at a time, tap the better one of three; the full card stays at the end. */
  | { type: "better-words-task" }
  /** Lesson 1.2: a text whose words and phrases are tappable; `need` right taps (of `targets`) finish it. */
  | { type: "tap-phrases"; text: string; targets: string[]; need: number; wrong: string; right: string }
  /** A.4: 1–3 examples after a structure, one at a time ("Keyingi misol"), each with browser audio and purple details. */
  | { type: "examples"; examples: StructureExample[]; green: string[]; /** The model-answer lines are this slow (seconds, shown as ~0:xx). */ seconds?: number }
  /** Lesson 6: six qo’shimcha savollar in a row (tap type → 5 s → 30 s → free check), no pictures. */
  | { type: "drill"; questions: DrillQuestion[] }
  | { type: "place-words" }
  /** The skeleton or a pattern with grey gap chips; speaker buttons on the green phrases. */
  | { type: "gaps"; text: string; green: string[]; title?: string; /** Tap-to-see glosses on the green phrases (A.2). */ glosses?: Gloss[]; /** The folded "O’zbekcha" row under the card (A.3). */ uz?: string }
  /** A model answer: details as purple chips, the browser voice, speaker buttons on the green phrases. */
  | { type: "model"; text: string; green: string[]; seconds?: number; glosses?: Gloss[] }
  /** Lesson 2.5: the "Vaqt belgilari" card (time bar with marks at 0:15 and 0:30). */
  | { type: "time-marks" }
  /**
   * The memorise ladder (A.5): level 1 = the full text, level 2 = about half of the skeleton words hidden,
   * level 3 = only the first letters; each level LADDER_REPEATS times (once since 20 Dec). The details always stay visible.
   */
  | { type: "rounds"; text: string; rounds: Array<1 | 2 | 3>; stop?: boolean }
  /** Lesson 2.5: read the model answer against the clock (free check of "In contrast" by 0:20, "difference" by 0:35). */
  | { type: "timed-read" }
  /** Lesson 2.6: rasm savoli on a new pair (H), 10 s prep, 45 s speaking, free check. */
  | { type: "picture-task"; pair: PairKey }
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

/** 4-savol · 5-savol · 6-savol (shown only on speaking screens, no times). Grey = not reached, blue = done or in progress. */
export type Part12MapState = [MapState12, MapState12, MapState12];
export type MapState12 = "done" | "progress" | undefined;

/* ───────────────────────── results (kept as short answer strings) ───────────────────────── */

/** Lesson 2.6: what the free check found. */
export interface PictureResult {
  both: boolean;
  /** Key phrases heard, of the 6 (KEY_PHRASES). */
  keys: number;
  /** Better words heard (from the 2.1 list). */
  words: number;
  seconds: number;
  peeks: number;
  /** When "In contrast" was heard (seconds), if it was. */
  contrastAt: number | null;
}

export const encodePicture = (r: PictureResult): string =>
  `b${+r.both}-k${r.keys}-w${r.words}-t${Math.round(r.seconds)}-p${r.peeks}-c${r.contrastAt === null ? "x" : Math.round(r.contrastAt)}`;

export function decodePicture(v: string | undefined): PictureResult | null {
  const m = /^b([01])-k([0-6])-w(\d+)-t(\d+)-p(\d+)-c(\d+|x)$/.exec(v ?? "");
  if (!m) return null;
  return { both: m[1] === "1", keys: +m[2], words: +m[3], seconds: +m[4], peeks: +m[5], contrastAt: m[6] === "x" ? null : +m[6] };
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

/** The six key phrases of the picture skeleton (lesson 2.6): one tick each; "appear / seem to be" is one of them. */
export const KEY_PHRASES: ReadonlyArray<{ label: string; variants: string[] }> = [
  { label: "depicts", variants: ["depicts"] },
  { label: "appear / seem to be", variants: ["appear to be", "appears to be", "seem to be", "seems to be"] },
  { label: "In contrast", variants: ["in contrast"] },
  { label: "The most striking difference", variants: ["the most striking difference"] },
  { label: "which", variants: ["which"] },
  { label: "while", variants: ["while"] },
];

/** Every spelling the recognition listens for in a rasm savoli answer (when each was first heard). */
export const WATCH_PICTURE = ["in contrast", "difference"];

/** Which of the six key phrases were said. */
export const keysHeard = (heard: string): boolean[] => KEY_PHRASES.map((k) => k.variants.some((v) => said(heard, v)));

/** Lesson 2.6 (and later rasm savoli checks): both pictures, the key phrases, the skeleton and the better words, from what was heard. */
export function checkPicture(heard: string): { both: boolean; keys: number; skeleton: boolean; words: number } {
  const both = said(heard, "first") && said(heard, "second");
  const skeleton = (said(heard, "appear to be") || said(heard, "appears to be") || said(heard, "seem to be") || said(heard, "seems to be")) && said(heard, "in contrast") && said(heard, "difference");
  const words = BETTER_WORDS.filter((w) => said(heard, w.better)).length;
  return { both, keys: keysHeard(heard).filter(Boolean).length, skeleton, words };
}

/** The key phrases needed in 2.6 (of 6). */
export const KEYS_TO_PASS = 5;

/** The 2.6 milestone: both pictures, at least 5 of the 6 key phrases, and not one look at the skeleton. */
export const pictureTaskPassed = (ctx: LessonContext, id: string): boolean => {
  const r = decodePicture(ctx.answers[id]);
  return !!r && r.both && r.keys >= KEYS_TO_PASS && r.peeks === 0;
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
  /** “What are the advantages / benefits of…?”: a sabab question; its hint opener is “I believe the main advantage is that…”. */
  advantage?: true;
}

export type FullTaskKey = "c" | "d" | "e" | "f" | "g";
export type FullTaskHelp = "lesson4" | "easy" | "normal" | "final";

export interface FullTask {
  key: FullTaskKey;
  pair: PairKey;
  q5: FollowQuestion;
  q6: FollowQuestion;
}

/** Lesson 4 (pair C), lesson 6's three tasks (D easy, E normal, G the final test) and lesson 7's free self-check (F). */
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
    q5: { text: "What are the advantages of online learning?", type: "sabab", short: "What are the advantages of…?", advantage: true },
    q6: { text: "Do you prefer studying online or in a classroom?", type: "tanlash", short: "Do you prefer…?" },
  },
  f: {
    key: "f",
    pair: "F",
    // The questions of the scored task (b1-part1-2-car-or-public-transport), so the free self-check asks what the real test asks.
    q5: { text: "What are the advantages of having your own car?", type: "sabab", short: "What are the advantages of…?", advantage: true },
    q6: { text: "Why do many people prefer to travel by bus or by metro?", type: "sabab", short: "Why do many people…?" },
  },
  g: {
    key: "g",
    pair: "G",
    q5: { text: "What are the benefits of reading books?", type: "sabab", short: "What are the benefits of…?", advantage: true },
    q6: { text: "Which do you prefer in your free time: reading or watching TV?", type: "tanlash", short: "Which do you prefer…?" },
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
const FOLLOW_KINDS: Record<PatternKey, { label: string; opener: string }> = {
  sabab: { label: "bu sabab haqidagi savol", opener: "I believe the main reason is that…" },
  tanlash: { label: "bu tanlash haqidagi savol", opener: "I prefer…, mainly because…" },
  ozim: { label: "bu o’zingiz haqingizdagi savol", opener: "The last time I…" },
};

/** The openings that count as the right pattern for this question (and what the answer is checked for). */
export const followOpenings = (q: FollowQuestion): string[] => openingsFor(q.text, q.type);

const followHint = (q: FollowQuestion): string => {
  const k = FOLLOW_KINDS[q.type];
  const opener = q.advantage ? "I believe the main advantage is that…" : q.type === "ozim" && isHowOften(q.text) ? "I … about twice a week…" : k.opener;
  return `“${q.short}” — ${k.label}: “${opener}”`;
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
    hints.push({ title: "Javob biroz qisqa", text: "Qolipdagi misol gapini ham ayting: “For instance…”" });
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

/* ───────────────────────── the memorise ladder (A.5) ───────────────────────── */

/** Each ladder level is done this many times. */
export const LADDER_REPEATS = 1;
/** Level 2 hides about this share of the skeleton words. */
export const LEVEL2_HIDE_SHARE = 0.5;

/**
 * The words of a marked text that belong to the skeleton (not a detail), numbered in reading order across its sentences:
 * the ones level 2 may hide. (Words under 3 letters stay: hiding "a" teaches nothing.)
 */
export function hideableWords(marked: string): number[] {
  const out: number[] = [];
  let index = 0;
  for (const sentence of markedSentences(marked)) {
    for (const { word, slot } of wordsOfSentence(sentence)) {
      if (!slot && word.replace(/[^\p{L}]/gu, "").length >= 3) out.push(index);
      index += 1;
    }
  }
  return out;
}

/**
 * Level 2's hidden words for each run: random, never a detail (only skeleton words are offered), and different
 * words each time (the sets share no word while the text is long enough), so the student cannot learn the gaps by
 * position. `random` is injectable for tests.
 */
export function hiddenWordSets(candidates: readonly number[], runs = LADDER_REPEATS, random: () => number = Math.random): Array<Set<number>> {
  const per = Math.max(1, Math.round(candidates.length * LEVEL2_HIDE_SHARE));
  const shuffle = (): number[] => {
    const a = [...candidates];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const sets: Array<Set<number>> = [];
  let pool = shuffle();
  for (let r = 0; r < runs; r++) {
    if (pool.length < per) pool = [...pool, ...shuffle().filter((w) => !pool.includes(w))];
    let take = pool.slice(0, per);
    pool = pool.slice(per);
    // Not enough words for disjoint sets: still never the same set twice in a row.
    if (sets.length > 0 && take.length === sets[sets.length - 1].size && take.every((w) => sets[sets.length - 1].has(w)) && candidates.length > per) {
      take = shuffle().slice(0, per);
    }
    sets.push(new Set(take));
  }
  return sets;
}

/** The words of one marked sentence, in order, each with whether it is part of a detail (slot). */
export function wordsOfSentence(sentence: string): Array<{ word: string; slot: boolean }> {
  return segments(sentence).flatMap((s) =>
    s.text
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => ({ word, slot: s.slot })),
  );
}

/** Lesson 6 "Tezkor savollar": the six free checks kept as one short answer ("d" + per question: pattern, first, seconds). */
export function encodeDrill(rows: readonly FollowUpResult[]): string {
  return `d${rows.map((r) => `${+r.pattern}${+r.first}${String(Math.min(99, Math.round(r.seconds))).padStart(2, "0")}`).join("")}`;
}

export function decodeDrill(v: string | undefined): FollowUpResult[] | null {
  const m = /^d((?:[01]{2}\d{2}){6})$/.exec(v ?? "");
  if (!m) return null;
  return (m[1].match(/.{4}/g) ?? []).map((c) => ({ pattern: c[0] === "1", first: c[1] === "1", seconds: +c.slice(2), peeks: 0 }));
}
