/**
 * The three memorising rounds of a Part 2 chunk (plan: "Lesson plan fixes" 27 and 34, final 6 Dec):
 *   1 = the full text, read aloud 2–3 times
 *   2 = `ROUND_TRIES` (1) try; an extra try hides a different set of words so the student cannot learn the gap
 *       positions, and each hiding about the same number (`GAP_SHARE` = a third of the text, a constant):
 *       try 1 plain words (outside key phrases), try 2 key-phrase words (plain words added if there are too few),
 *       try 3 a mix (`keyRoundTokens`)
 *   3 = one try, the first letters of every word, the student's own details too: `firstLetterToken`'s rules, so
 *       words of 1–3 letters and numbers stay in full, th/sh/ch/wh/ph keep two letters, the rest of each word is hidden
 * Every try starts with all hidden words closed again. First letters were too hard as round 2, so they are round 3.
 * Pure and deterministic.
 */
export type RoundNo = 1 | 2 | 3;

export interface Token {
  /** The word as written, punctuation included. */
  word: string;
  /** What the student sees in this round. */
  shown: string;
  hidden: boolean;
  /** A cue word kept visible (slot cues). */
  cue: boolean;
  /** Slot-change drills: the number (1–5) of the changing slot this word starts, matching its row in "Yordam". */
  badge?: number;
  /** Part 3: a part label (KIRISH …), always shown. */
  label?: boolean;
  /** Part 3: a word of the student's own idea (a brand chip), always shown. */
  idea?: boolean;
  /** Part 2: the word belongs to a key phrase (kept marked in every round, also while it is hidden). */
  key?: boolean;
  /** Part 2: which key phrase (words with the same number are one phrase, drawn as one highlight). */
  phrase?: number;
  /** Part 2: the reason of the key phrase this word is in. */
  reason?: string;
}

const wordsOf = (text: string): string[] => text.split(/\s+/).filter(Boolean);
const core = (word: string): string => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

function firstLetters(word: string): string {
  const m = word.match(/^([^\p{L}\p{N}]*)([\p{L}\p{N}])([\s\S]*)$/u);
  if (!m) return word;
  const trailing = word.match(/[^\p{L}\p{N}]+$/u)?.[0] ?? "";
  return `${m[1]}${m[2]}${trailing}`;
}

/** Words that start with these two letters keep both in the first-letter round ("th▁▁", not "t▁▁▁"). */
const DIGRAPHS = ["th", "sh", "ch", "wh", "ph"];
/** Numbers and ordinals (17, 2020, 9th, 2): always shown in full in the first-letter round. */
const isNumberWord = (core: string): boolean => /^\d+(st|nd|rd|th)?$/i.test(core);

/**
 * Round 2 (first letters, plan: "First-letter round rules"): words of 1–3 letters (I, a, it, was, my, the) and numbers
 * or ordinals show in full; words starting with th/sh/ch/wh/ph keep both letters; every other word keeps its first
 * letter. Punctuation stays. A word shown in full is not hidden.
 */
export function firstLetterToken(word: string, cue = false): Token {
  const c = core(word);
  if (c.length <= 3 || isNumberWord(c)) return { word, shown: word, hidden: false, cue };
  const m = word.match(/^([^\p{L}\p{N}]*)([\s\S]*?)([^\p{L}\p{N}]*)$/u);
  const [lead, body, trail] = m ? [m[1], m[2], m[3]] : ["", word, ""];
  const keep = DIGRAPHS.includes(body.slice(0, 2).toLowerCase()) ? 2 : 1;
  return { word, shown: `${lead}${body.slice(0, keep)}${trail}`, hidden: true, cue };
}

/** Round 3: the whole word hidden (its punctuation stays); the screen draws it invisible at its real width, underlined. */
export function hiddenToken(word: string, cue = false): Token {
  const trailing = word.match(/[^\p{L}\p{N}]+$/u)?.[0] ?? "";
  return { word, shown: "_".repeat(Math.max(2, core(word).length)) + trailing, hidden: true, cue };
}

/* ---- Part 2 key-phrase rounds (items 27 and 34) ---- */

/** One word of a sentence: `phrase` = the key phrase it belongs to (words with the same number are one phrase). */
export interface KeyWord {
  word: string;
  phrase?: number;
  /** The one-line reason a key phrase raises the band (shown when the student taps the phrase). */
  reason?: string;
}

/**
 * Words round 2 never hides ("the", "my", "of" …): they carry no meaning to memorise. Round 3 hides them like any word.
 * A key phrase made only of such words (rare) falls back to all its words, so it still gets its gap.
 */
export const FILLER_WORDS: ReadonlySet<string> = new Set(
  "a an the my your his her its our their i me we you he she it they of to in on at for by with from and or but is am are was were be been that this so as".split(" "),
);

/** Rounds 2 and 3 are said once each (23 Dec: were 3 tries; most students left Part 2 inside a memorising lesson). */
export const ROUND_TRIES = 1;
/** Extra tries ("Yana bir urinish") go through this many different sets of hidden words. */
export const GAP_SETS = 3;
/** After the last try of round 2 or 3, the next round opens when at least this share of the sentences was said. */
export const ROUND_PASS_SHARE = 3 / 4;
/**
 * Tries that heard the student but missed a sentence, before the tick list is offered as a way on (owner, 13 Dec: half the
 * students quit Part 2 lesson 2 before its first reading round was done; the speech check kept mishearing a sentence).
 */
export const NEAR_MISS_TRIES = 2;
/** The share of the text's words hidden in every try of round 2 (a constant: each try is about equally hard). */
export const GAP_SHARE = 1 / 3;

/** `n` items spread evenly along `pool` (the whole pool when it has no more than `n`). */
function spread<T>(pool: readonly T[], n: number): T[] {
  if (n <= 0) return [];
  if (n >= pool.length) return [...pool];
  return Array.from({ length: n }, (_, i) => pool[Math.floor(((i + 0.5) * pool.length) / n)]);
}

/**
 * Which words round 2 hides on try `attempt` (0, 1, 2; more wraps round): always `round(share × words)` words, spread
 * along the text. Try 1 takes plain words first, try 2 key-phrase words first, try 3 half of each; whatever a first
 * choice cannot fill comes from the next one, and filler words ("the", "my") only when nothing else is left. A try
 * prefers words no earlier try hid, so the three sets differ.
 */
function gapWords(words: readonly KeyWord[], attempt: number): Set<KeyWord> {
  const n = Math.round(words.length * GAP_SHARE);
  const isFiller = (w: KeyWord) => FILLER_WORDS.has(core(w.word).toLowerCase());
  const plain = words.filter((w) => w.phrase === undefined && !isFiller(w));
  const key = words.filter((w) => w.phrase !== undefined && !isFiller(w));
  const fillers = words.filter(isFiller);
  const used = new Set<KeyWord>();
  /** Up to `count` words from the pools in order, fresh (never hidden by an earlier try) ones first. */
  const take = (count: number, pools: KeyWord[][], avoid: ReadonlySet<KeyWord>): KeyWord[] => {
    const out: KeyWord[] = [];
    // Order of preference: fresh words of each pool in turn, then reused ones, and fillers only when nothing else is left.
    for (const [freshOnly, list] of [[true, pools], [false, pools], [true, [fillers]], [false, [fillers]]] as const) {
      for (const pool of list) {
        const open = pool.filter((w) => !out.includes(w) && !(freshOnly && (used.has(w) || avoid.has(w))));
        out.push(...spread(open, count - out.length));
      }
    }
    return out;
  };
  const none = new Set<KeyWord>();
  let picked: KeyWord[] = [];
  for (let t = 0; t <= attempt % GAP_SETS; t++) {
    if (t === 0) picked = take(n, [plain, key], none);
    else if (t === 1) picked = take(n, [key, plain], none);
    else {
      const half = take(Math.ceil(n / 2), [key, plain], none);
      picked = [...half, ...take(n - half.length, [plain, key], new Set(half))];
    }
    if (t < attempt % GAP_SETS) picked.forEach((w) => used.add(w));
  }
  return new Set(picked);
}

/**
 * The words of the Part 2 memorising rounds, from sentences whose key phrases are marked: round 1 all words visible;
 * round 2 a third of the words hidden, a different set on each of its 3 tries (`attempt` = the tries finished before);
 * round 3 the first letters of every word (own details too). Words of key phrases carry `key` in every round.
 */
export function keyRoundTokens(sentences: readonly (readonly KeyWord[])[], round: RoundNo, attempt = 0): Token[][] {
  const hidden = round === 2 ? gapWords(sentences.flat(), attempt) : new Set<KeyWord>();
  return sentences.map((sentence) =>
    sentence.map((w) => {
      const key = w.phrase !== undefined;
      const tok = round === 3 ? firstLetterToken(w.word) : hidden.has(w) ? hiddenToken(w.word) : { word: w.word, shown: w.word, hidden: false, cue: false };
      return key ? { ...tok, key, phrase: w.phrase, ...(w.reason && { reason: w.reason }) } : tok;
    }),
  );
}

/**
 * The words shown in a round. `keep` = lowercase words that stay fully visible (cues). Round 2 shows only first letters
 * (`firstLetterToken`); round 3 hides every word whole (`shown` is underscores: no letter shows). Kept cues always show.
 */
export function roundTokens(sentences: readonly string[], round: RoundNo, keep: ReadonlySet<string> = new Set()): Token[][] {
  return sentences.map((sentence) =>
    wordsOf(sentence).map((word) => {
      const cue = keep.has(core(word).toLowerCase());
      if (round === 1 || cue) return { word, shown: word, hidden: false, cue };
      if (round === 2) return firstLetterToken(word, cue);
      return hiddenToken(word, cue);
    }),
  );
}

export const hiddenShare = (tokens: Token[][]): number => {
  const all = tokens.flat();
  return all.length ? all.filter((t) => t.hidden).length / all.length : 0;
};

/**
 * How many cues to keep after `practised` clean runs (cues fade: fewer each time, until none).
 * 0 runs: all cues, 1 run: two thirds, 2 runs: one third, 3+ runs: none.
 */
export function fadedCues(cues: readonly string[], practised: number): string[] {
  const keepShare = practised <= 0 ? 1 : practised === 1 ? 2 / 3 : practised === 2 ? 1 / 3 : 0;
  return cues.slice(0, Math.round(cues.length * keepShare));
}

/** The join round: one cue word per sentence, everything else hidden. */
export function joinTokens(sentences: readonly string[], cues: readonly string[]): Token[][] {
  return sentences.map((sentence, i) => {
    const cue = cues[i]?.toLowerCase();
    return wordsOf(sentence).map((word) => {
      const isCue = cue !== undefined && core(word).toLowerCase() === cue;
      return isCue ? { word, shown: word, hidden: false, cue: true } : { word, shown: firstLetters(word), hidden: true, cue: false };
    });
  });
}
