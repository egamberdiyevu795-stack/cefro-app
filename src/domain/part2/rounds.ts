/**
 * The three memorising rounds of a chunk (plan: "Memorising rounds"):
 *   1 = the personalised text read aloud (with a warning that the next round hides words)
 *   2 = first letters only (`firstLetterToken`)
 *   3 = every word fully hidden (an invisible word of the real width over an underline)
 * Each round is harder than the one before (UX audit item 26). Pure and deterministic.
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
