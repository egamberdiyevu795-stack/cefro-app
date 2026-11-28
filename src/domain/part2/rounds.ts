/**
 * The three memorising rounds of a chunk (plan: "Memorising rounds"):
 *   1 = the personalised text read aloud (with a warning that the next round hides words)
 *   2 = about half of the words hidden
 *   3 = first letters only
 * Cues fade with practice (START and END: cues only on the changing slots). Pure and deterministic.
 */
export type RoundNo = 1 | 2 | 3;

export interface Token {
  /** The word as written, punctuation included. */
  word: string;
  /** What the student sees in this round. */
  shown: string;
  hidden: boolean;
  /** A cue word kept visible (join round / slot cues). */
  cue: boolean;
}

const wordsOf = (text: string): string[] => text.split(/\s+/).filter(Boolean);
const core = (word: string): string => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

function firstLetters(word: string): string {
  const m = word.match(/^([^\p{L}\p{N}]*)([\p{L}\p{N}])([\s\S]*)$/u);
  if (!m) return word;
  const trailing = word.match(/[^\p{L}\p{N}]+$/u)?.[0] ?? "";
  return `${m[1]}${m[2]}${trailing}`;
}

/**
 * The words shown in a round. `keep` = lowercase words that stay fully visible (cues). Round 2 hides every second
 * word (index 1, 3, 5 …) of each sentence, never a kept cue; round 3 shows only first letters, cues still kept.
 */
export function roundTokens(sentences: readonly string[], round: RoundNo, keep: ReadonlySet<string> = new Set()): Token[][] {
  return sentences.map((sentence) =>
    wordsOf(sentence).map((word, i) => {
      const cue = keep.has(core(word).toLowerCase());
      if (round === 1 || cue) return { word, shown: word, hidden: false, cue };
      if (round === 2) return i % 2 === 1 ? { word, shown: "_".repeat(Math.max(2, core(word).length)) + (word.match(/[^\p{L}\p{N}]+$/u)?.[0] ?? ""), hidden: true, cue } : { word, shown: word, hidden: false, cue };
      return { word, shown: firstLetters(word), hidden: true, cue };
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
