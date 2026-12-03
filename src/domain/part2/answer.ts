import { detailKeys, parseSegments, resolveSlots, segmentsText, type Details, type Segment } from "./markup";

/**
 * CEFRO v2, Part 2: the one master answer (plan: "Master answer v6", approved 28 Nov, ~200 words) and the card-by-card
 * fit. START (Q1) + MIDDLE (never changes) + END (Q2), then the Q3 frame. Wording is the plan's, word for word.
 */

export type ChunkId = "start" | "middle1" | "middle2" | "end";
export type SetId = "happy" | "bad";

export interface Sentence {
  id: string;
  /** Which card question this sentence answers (badge Q1/Q2). The MIDDLE has none. */
  q?: 1 | 2;
  segments: Segment[];
  text: string;
}

export interface DetailSpec {
  label: string;
  example: string;
}

/** The student's own details (square brackets in the master answer). `example` fills the box on "Use example". */
export const DETAILS: Readonly<Record<string, DetailSpec>> = {
  exam: { label: "exam", example: "IELTS" },
  year: { label: "year", example: "2020" },
  age: { label: "age", example: "17" },
  school: { label: "school", example: "school" },
  people: { label: "who with", example: "my parents" },
  grade: { label: "grade", example: "9th" },
  hours: { label: "hours a day", example: "2" },
  university: { label: "university", example: "university" },
  medicine: { label: "medicine", example: "medicine" },
  band: { label: "target score", example: "band 7" },
  subject: { label: "subject", example: "English" },
  friend1: { label: "friend 1", example: "Aziz" },
  friend2: { label: "friend 2", example: "Sardor" },
  role: { label: "your role", example: "to check our speaking" },
  home: { label: "where", example: "home" },
};

export interface SetWords {
  result: string;
  feel: string;
  because: string;
  was: string;
}
export const SETS: Readonly<Record<SetId, SetWords>> = {
  happy: { result: "the score I had dreamed of", feel: "happy", because: "Thanks to", was: "was" },
  bad: { result: "much lower than I had expected", feel: "upset", because: "Because of", was: "was not" },
};

export type Tier = "easy" | "normal" | "hard";

export interface CardFit {
  taskId: string;
  title: string;
  tier: Tier;
  /** Intro noun: "I have had many {intro}, but this one is special for me." */
  intro: string;
  /** The Q1 sentence(s): names exactly what Q1 asks. */
  q1: string;
  /** The set the card usually takes. */
  set: SetId;
  /** The closing noun, for each set. */
  closing: Record<SetId, string>;
  /** Default "of my life". */
  closingTail?: string;
  /** Teamwork: "all three of us" (plural subject in the END). */
  plural?: boolean;
  /** One MIDDLE bridge line (hard cards). */
  middleBridge?: string;
  /** One END bridge line (hard cards). */
  endBridge?: string;
}

export const CARDS: readonly CardFit[] = [
  {
    taskId: "b2-part2-happy-day",
    title: "A happy day",
    tier: "easy",
    intro: "happy days",
    q1: "It was the day when I got my [exam] exam result. This happened in [year], when I was [age]. I was at [school] with [people].",
    set: "happy",
    closing: { happy: "happiest day", bad: "saddest day" },
  },
  {
    taskId: "b2-part2-trying-and-failing",
    title: "Trying and failing",
    tier: "easy",
    intro: "failures",
    q1: "I was trying to get [band] in [exam], because I wanted to study at [university].",
    set: "bad",
    closing: { happy: "best day", bad: "worst day" },
  },
  {
    taskId: "b2-part2-advice-from-someone",
    title: "Advice from someone",
    tier: "normal",
    intro: "pieces of advice",
    q1: "The advice came from my [subject] teacher, when I was in [grade] grade and had no plans for the future.",
    set: "happy",
    closing: { happy: "best advice", bad: "worst advice" },
  },
  {
    taskId: "b2-part2-goal-you-set",
    title: "A goal you set",
    tier: "normal",
    intro: "goals",
    q1: "My goal was to get [band] in [exam], because I wanted to study at [university].",
    set: "happy",
    closing: { happy: "most important goal", bad: "hardest goal" },
  },
  {
    taskId: "b2-part2-important-decision",
    title: "An important decision",
    tier: "normal",
    intro: "important decisions",
    q1: "In [grade] grade, I decided to learn English seriously.",
    set: "happy",
    closing: { happy: "best decision", bad: "worst decision" },
  },
  {
    taskId: "b2-part2-working-in-a-team",
    title: "Working in a team",
    tier: "hard",
    intro: "team projects",
    q1: "The task was to prepare for [exam], and my team was my friends [friend1] and [friend2].",
    set: "happy",
    closing: { happy: "best team experience", bad: "worst team experience" },
    plural: true,
    middleBridge: "My friends and I decided to prepare together, and my role was [role].",
  },
  {
    taskId: "b2-part2-a-tradition",
    title: "A tradition",
    tier: "hard",
    intro: "family traditions",
    q1: "In my family, we have a tradition of celebrating every big achievement together, with a big dinner at [home].",
    set: "happy",
    closing: { happy: "favourite family tradition", bad: "least favourite family tradition" },
    closingTail: "I have",
    endBridge: "That evening, my whole family celebrated my result together at a big dinner, and what I enjoy most is that everyone feels proud of each other.",
  },
];

export const cardById = (taskId: string): CardFit | undefined => CARDS.find((c) => c.taskId === taskId);

/** Slot words of a card in a set (what the student changes). */
export function slotsFor(card: CardFit, set: SetId): Record<string, string> {
  const s = SETS[set];
  const plural = card.plural === true;
  return {
    intro: card.intro,
    result: s.result,
    feel: s.feel,
    because: s.because,
    sub: plural ? "all three of us" : "I",
    was: plural ? (set === "bad" ? "were not" : "were") : s.was,
    closing: card.closing[set],
    tail: card.closingTail ?? "of my life",
  };
}

/* ---- the frozen MIDDLE (score lines marked ==phrase|reason==; at most 5 per chunk) ---- */

const MIDDLE_1: string[] = [
  "Back in [grade] grade, my teacher ==advised me to learn|reporting verb + infinitive (B2 grammar)== a foreign language.",
  "At that time, I did not realise ==how important this advice was|embedded question: the word order stays like a statement (B2 grammar)==.",
  "==If my teacher had not given me this advice, I would never have started|third conditional: an unreal past (B2 grammar)== learning English.",
  "==Although it was not easy|contrast linker (B2 cohesion)==, I studied for [hours] hours every day.",
];
const MIDDLE_2: string[] = [
  "I ==put a lot of effort into|natural collocation (B2 vocabulary)== my studies, but sometimes I wanted to give up, ==especially when|adds a reason clearly (B2 cohesion)== I got a low score in my first mock exam.",
  "However, ==instead of giving up|preposition + -ing (B2 grammar)==, I focused on my weak points.",
  "Step by step, I ==made significant progress|natural collocation (B2 vocabulary)==, and I felt ready.",
];

/** One cue word per MIDDLE sentence (the join round): teacher, realise, if, although, effort, instead, progress. */
export const MIDDLE_CUES: readonly string[] = ["teacher", "realise", "if", "although", "effort", "instead", "progress"];

export const EMERGENCY_EXIT = "In the end, I got my result, and it was the {closing} {tail}.";
export const Q3_FRAME = ["I think people…", "because…", "For example, …"] as const;
export const Q3_FRAME_TEXT = "I think people… because… For example, …";

export interface BuiltAnswer {
  start: Sentence[];
  middle1: Sentence[];
  middle2: Sentence[];
  end: Sentence[];
  emergency: Sentence;
}

const labels = Object.fromEntries(Object.entries(DETAILS).map(([k, v]) => [k, v.label]));

function sentence(id: string, template: string, slots: Record<string, string>, details: Details, q?: 1 | 2): Sentence {
  const segments = parseSegments(resolveSlots(template, slots), details, labels);
  return { id, q, segments, text: segmentsText(segments) };
}

/** The whole answer for a card in a set, with the student's details filled in. */
export function buildAnswer(card: CardFit, set: SetId, details: Details = {}): BuiltAnswer {
  const slots = slotsFor(card, set);
  const mk = (id: string, t: string, q?: 1 | 2) => sentence(id, t, slots, details, q);
  const start = [
    mk("start-0", "==I have had many|present perfect with a contrast (B2 grammar)== {intro}, but this one is special for me."),
    ...card.q1.split(/(?<=\.)\s+/).map((t, i) => mk(`start-q1-${i}`, t, 1)),
  ];
  const middle1 = MIDDLE_1.map((t, i) => mk(`m1-${i}`, t));
  const middle2 = [...(card.middleBridge ? [mk("m-bridge", card.middleBridge)] : []), ...MIDDLE_2.map((t, i) => mk(`m2-${i}`, t))];
  const end = [
    mk("end-0", "When I saw my result, ==I could not believe my eyes|natural idiom (B2 vocabulary)==, because it was {result}.", 2),
    mk("end-1", "I was so {feel} ==that I could not sleep|result clause after \"so\" (B2 grammar)== that night.", 2),
    mk("end-2", "{because} this result, {sub} {was} accepted to [university].", 2),
    ...(card.endBridge ? [mk("end-bridge", card.endBridge, 2)] : []),
    mk("end-3", "That is why this was the {closing} {tail}.", 2),
  ];
  const emergency = mk("emergency", EMERGENCY_EXIT, 2);
  return { start, middle1, middle2, end, emergency };
}

export const CHUNK_ORDER: readonly ChunkId[] = ["start", "middle1", "middle2", "end"];
export const CHUNK_LABEL: Record<ChunkId, string> = { start: "START", middle1: "MIDDLE", middle2: "MIDDLE", end: "END" };
/** The three tracker stages. */
export const TRACKER = ["START", "MIDDLE", "END"] as const;

export const chunkText = (sentences: readonly Sentence[]): string => sentences.map((s) => s.text).join(" ");
export const countWords = (text: string): number => text.split(/\s+/).filter(Boolean).length;

/** Details a chunk's sentences ask for (keys). */
export function chunkDetailKeys(card: CardFit, set: SetId, chunk: ChunkId): string[] {
  const built = buildAnswer(card, set, {});
  return [...new Set(built[chunk].flatMap((s) => s.segments.flatMap((g) => (g.kind === "detail" ? [g.key] : []))))];
}

/** Every detail key a card needs (for the full-answer view). */
export function allDetailKeys(card: CardFit): string[] {
  const keys = new Set<string>();
  for (const c of CHUNK_ORDER) for (const k of chunkDetailKeys(card, card.set, c)) keys.add(k);
  return [...keys];
}

/* ---- timing: the timer bar (estimate; real seconds come from the B1 recordings) ---- */

/** Assumed speaking speed of a B1 student, words per minute. Replace with the measured value from recordings. */
export const WORDS_PER_MINUTE = 133;
export const secondsFor = (words: number): number => Math.round((words / WORDS_PER_MINUTE) * 60);
export const EXAM_SECONDS = 120;
export const STORY_SECONDS = 90;
export const Q3_SECONDS = 30;

export const formatClock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

export { detailKeys };
