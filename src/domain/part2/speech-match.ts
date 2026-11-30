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
