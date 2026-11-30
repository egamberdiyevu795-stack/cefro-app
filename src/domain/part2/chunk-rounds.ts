import { CARDS, MIDDLE_CUES, buildAnswer, type CardFit, type ChunkId, type Sentence, type SetId } from "./answer";
import { heardPhrase } from "./speech-match";
import { roundTokens, joinTokens, type Token } from "./rounds";
import type { ExtraDetails, ReviewChunk, StartDetails } from "./start-details";

/*
 * Lessons 3a, 3b and 4 (the MIDDLE and the END) and 5 (question 3): which sentences the student learns, which words the
 * rounds hide, the warm-up cues and the quick check of the question-3 formula. Pure, so it is tested without a browser.
 */

/** The card the chunk lessons are learned on: "A happy day" (the happy set); the flip drill uses "Trying and failing" (the bad set). */
export const MODEL_CARD: CardFit = CARDS[0];
export const FLIP_CARD: CardFit = CARDS[1];

/** The student's details in the master answer's own keys (`school` is where the START says "I was at …"). */
export function answerDetails(details: StartDetails, extras: ExtraDetails): Record<string, string> {
  const out: Record<string, string> = {};
  if (details.exam) out.exam = details.exam;
  if (details.year) out.year = details.year;
  if (details.age) out.age = details.age;
  if (details.place) out.school = details.place;
  if (details.people) out.people = details.people;
  if (extras.grade) out.grade = extras.grade;
  if (extras.hours) out.hours = extras.hours;
  if (extras.university) out.university = extras.university;
  return out;
}

/** The sentences of the MIDDLE (part 1 or 2) or the END, filled with the student's details. */
export function chunkSentences(chunk: Exclude<ChunkId, "start">, details: StartDetails, extras: ExtraDetails, card: CardFit = MODEL_CARD, set: SetId = "happy"): Sentence[] {
  return buildAnswer(card, set, answerDetails(details, extras))[chunk];
}

/** The whole MIDDLE (both halves), as the join round says it. */
export const middleSentences = (details: StartDetails, extras: ExtraDetails): Sentence[] => [
  ...chunkSentences("middle1", details, extras),
  ...chunkSentences("middle2", details, extras),
];

/** Which saved review mark a chunk belongs to (the two halves of the MIDDLE share one). */
export const reviewChunkOf = (chunk: ChunkId): ReviewChunk => (chunk === "middle1" || chunk === "middle2" ? "middle" : chunk);

const trimCore = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").toLowerCase();

/** The student's own words in a chunk (details and the changing slot words): always hidden in round 2. */
export function personalWords(sentences: readonly Sentence[]): Set<string> {
  const words = sentences.flatMap((s) => s.segments.filter((g) => (g.kind === "detail" && g.filled) || g.kind === "slot").flatMap((g) => g.text.split(/\s+/)));
  return new Set(words.map(trimCore).filter(Boolean));
}

/**
 * The words shown in a round of a chunk: 1 all, 2 about half hidden (every second word, and always the student's own
 * words), 3 first letters only, 4 the join round (one cue word per sentence).
 */
export function chunkRoundTokens(texts: readonly string[], round: 1 | 2 | 3 | 4, personal: ReadonlySet<string> = new Set()): Token[][] {
  if (round === 4) return joinTokens(texts, MIDDLE_CUES);
  const tokens = roundTokens(texts, round);
  if (round === 1) return tokens;
  // Round 3: the student's own words (details and the changing slot words) always show in full.
  if (round === 3) return tokens.map((sentence) => sentence.map((t) => (personal.has(trimCore(t.word)) ? { ...t, shown: t.word, hidden: false } : t)));
  return tokens.map((sentence) =>
    sentence.map((t) => {
      if (t.hidden || !personal.has(trimCore(t.word))) return t;
      const trailing = t.word.match(/[^\p{L}\p{N}]+$/u)?.[0] ?? "";
      return { ...t, shown: "_".repeat(Math.max(2, trimCore(t.word).length)) + trailing, hidden: true };
    }),
  );
}

/** The five words the flip drill changes, as (happy → bad) pairs, read from the two sets of the master answer. */
export function flipPairs(): Array<{ happy: string; bad: string }> {
  const happy = buildAnswer(MODEL_CARD, "happy", {}).end.flatMap((s) => s.segments.filter((g) => g.kind === "slot").map((g) => g.text));
  const bad = buildAnswer(FLIP_CARD, "bad", {}).end.flatMap((s) => s.segments.filter((g) => g.kind === "slot").map((g) => g.text));
  // The two cards also differ in the closing noun ("happiest day" / "worst day"): that is the fifth changing word.
  return happy.map((h, i) => ({ happy: h, bad: bad[i] })).filter((p) => p.happy !== p.bad);
}

/* ---- the 20-second warm-up: cue words of the parts already learned ---- */

export const WARMUP_SECONDS = 20;

/** Cue words per part. START: the changing intro word and the five details; MIDDLE: the join cues; END: the changing words. */
export const WARMUP_CUES: Record<"start" | "middle" | "end", string[]> = {
  start: ["many", "special", "result", "year", "age", "with"],
  middle: [...MIDDLE_CUES],
  end: ["believe", "score", "so… that", "thanks to", "accepted", "life"],
};

/* ---- lesson 5: the question-3 formula (1 · I think people… 2 · because… 3 · For example, …) ---- */

export interface Q3Steps {
  /** The word "people": the answer is a general opinion, not the student's own story. */
  people: boolean;
  because: boolean;
  example: boolean;
  all: boolean;
}

/** What the browser heard against the three steps. Any wording is fine as long as the three signal words are there. */
export function checkQ3(heard: string): Q3Steps {
  const people = heardPhrase(heard, "people");
  const because = heardPhrase(heard, "because");
  const example = heardPhrase(heard, "for example") || heardPhrase(heard, "for instance");
  return { people, because, example, all: people && because && example };
}

/** The Q3 time aim: about 30 seconds; under 20 s the check says "a bit short". */
export const Q3_AIM_SECONDS = 30;
export const Q3_MIN_SECONDS = 20;
/** The speaking time is always from the recording; this is the fallback guard if none could be made. */
export const isShort = (seconds: number): boolean => seconds < Q3_MIN_SECONDS;

/** Lesson 3a asks for the grade and hours, lesson 4 for the university: the screen's button waits for them. */
export function extrasReady(extras: ExtraDetails, form: "middle" | "university"): boolean {
  return form === "middle" ? Boolean(extras.grade?.trim() && extras.hours?.trim()) : Boolean(extras.university?.trim());
}
