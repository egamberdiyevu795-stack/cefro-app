/**
 * The speech check passes a sentence at about 80% of its words matched (it can't judge pronunciation).
 * Matching is the longest common run of words in order, so a skipped or added word costs little.
 */
export const PASS_SHARE = 0.8;

export const normaliseWords = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^\p{L}\p{N}'\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

/** Share (0–1) of the expected words found, in order, in what was heard. */
export function matchShare(expected: string, heard: string): number {
  const a = normaliseWords(expected);
  const b = normaliseWords(heard);
  if (a.length === 0) return 1;
  let prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array<number>(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    prev = cur;
  }
  return prev[b.length] / a.length;
}

export const passes = (expected: string, heard: string, share = PASS_SHARE): boolean => matchShare(expected, heard) >= share;

/** Q3: did the student use the three steps of the frame? */
export function q3FrameCheck(heard: string): { think: boolean; because: boolean; example: boolean; all: boolean } {
  const text = ` ${normaliseWords(heard).join(" ")} `;
  const think = /\bi think (that )?(people|young people|most people|many people)\b/.test(text);
  const because = /\bbecause\b/.test(text);
  const example = /\bfor example\b|\bfor instance\b/.test(text);
  return { think, because, example, all: think && because && example };
}

/** Was this word or phrase said (as whole words)? */
export function heardPhrase(heard: string, phrase: string): boolean {
  return ` ${normaliseWords(heard).join(" ")} `.includes(` ${normaliseWords(phrase).join(" ")} `);
}

/* ---- key phrases said (plan item 29: the free speech check counts key phrases, it does not score) ---- */

const SMALL_NUMBERS = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");
const ORDINALS = "zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth".split(" ");

/** A number or ordinal as the speech check may write it: "9th", "ninth" and "9" are one word. */
function numberForm(word: string): string {
  const ord = /^(\d+)(st|nd|rd|th)$/.exec(word);
  if (ord) return ORDINALS[Number(ord[1])] ?? word;
  if (/^\d+$/.test(word)) return SMALL_NUMBERS[Number(word)] ?? word;
  return word;
}

function editDistanceAtMost(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length] <= max;
}

/**
 * Lenient word match: the same word, the same number written another way, or a near miss (one letter off in a word of
 * 4+ letters, two in a word of 8+): free recognition mishears Uzbek-accented English, and a mishearing is not an error.
 */
export function leniently(expected: string, heard: string): boolean {
  if (expected === heard) return true;
  const a = numberForm(expected);
  const b = numberForm(heard);
  if (a === b) return true;
  const short = Math.min(a.length, b.length);
  return short >= 4 && editDistanceAtMost(a, b, short >= 8 ? 2 : 1);
}

/** A key phrase counts as said when this share of its words was recognised (order does not matter). */
export const KEY_PHRASE_SHARE = 0.66;

export interface KeyPhraseCheck {
  /** How many key phrases the text has. */
  total: number;
  /** How many of them were said. */
  said: number;
  /** Per word of the input (same order): false for a word of a key phrase that was not heard; true for every other word. */
  heard: boolean[];
}

/**
 * The key phrases said, from what the browser heard: each phrase's words are looked for in the whole transcript (each
 * heard word used once). Words outside key phrases are not checked. It never judges pronunciation and never scores.
 */
export function checkKeyPhrases(words: ReadonlyArray<{ word: string; phrase?: number }>, heardText: string): KeyPhraseCheck {
  const pool = normaliseWords(heardText);
  const used = pool.map(() => false);
  const found = (expected: string): boolean => {
    let at = pool.findIndex((h, i) => !used[i] && h === expected);
    if (at < 0) at = pool.findIndex((h, i) => !used[i] && leniently(expected, h));
    if (at < 0) return false;
    used[at] = true;
    return true;
  };
  const heard = words.map(() => true);
  const share = new Map<number, { words: number; heard: number }>();
  words.forEach((w, i) => {
    if (w.phrase === undefined) return;
    const parts = normaliseWords(w.word);
    const hit = parts.length === 0 ? true : parts.map(found).every(Boolean);
    heard[i] = hit;
    const entry = share.get(w.phrase) ?? { words: 0, heard: 0 };
    entry.words += 1;
    if (hit) entry.heard += 1;
    share.set(w.phrase, entry);
  });
  const said = [...share.values()].filter((p) => p.heard / p.words >= KEY_PHRASE_SHARE).length;
  return { total: share.size, said, heard };
}
