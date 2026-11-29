import type { Sentence } from "@/content/lesson-flow";

/*
 * Pure helpers for the speech checks and the memorising rounds. A sentence passes the speech check at about 80% of its
 * words matched (the check cannot judge pronunciation); the rounds hide words by round (docs: memorising rounds).
 */

/** A sentence passes at this share of its words heard (docs: speech check passes a sentence at about 80%). */
export const PASS_RATIO = 0.8;

export function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9'\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** The share of the target's words that were heard (each heard word counts once), 0–1. */
export function matchRatio(target: string, heard: string): number {
  const want = words(target);
  if (want.length === 0) return 1;
  const pool = new Map<string, number>();
  for (const w of words(heard)) pool.set(w, (pool.get(w) ?? 0) + 1);
  let hit = 0;
  for (const w of want) {
    const n = pool.get(w) ?? 0;
    if (n > 0) {
      hit += 1;
      pool.set(w, n - 1);
    }
  }
  return hit / want.length;
}

export const passes = (target: string, heard: string) => matchRatio(target, heard) >= PASS_RATIO;

/** Does what was heard contain this word or phrase (whole words)? */
export function heardPhrase(heard: string, phrase: string): boolean {
  const h = ` ${words(heard).join(" ")} `;
  return h.includes(` ${words(phrase).join(" ")} `);
}

/** Grammar words: hidden in round 2 together with the student's own details. */
const GRAMMAR = new Set(
  "i me my we you he she it they a an the is was were be been am are have has had do did not no but and or so that this these those to of in on at with for from by as if when because although however than then at into who which what how very too can could would will".split(" "),
);

export interface RoundWord {
  /** The word as written, with its punctuation. */
  text: string;
  /** The student's own detail (shown as a box in the rounds). */
  detail: boolean;
}

export function roundWords(sentence: Sentence): RoundWord[] {
  const out: RoundWord[] = [];
  for (const piece of sentence) {
    for (const part of piece.t.split(/\s+/).filter(Boolean)) out.push({ text: part, detail: piece.k === "detail" });
  }
  return out;
}

/** Round 2: which words are hidden (true) — grammar words and the student's own details, about half the words. */
export function hiddenInRound2(list: RoundWord[]): boolean[] {
  const hidden = list.map((w) => w.detail || GRAMMAR.has(w.text.toLowerCase().replace(/[^a-z']/g, "")));
  const count = hidden.filter(Boolean).length;
  // A sentence with few grammar words still loses about a third of its words.
  if (count < list.length * 0.35) {
    let n = 0;
    for (let i = 0; i < hidden.length && count + n < list.length * 0.4; i += 1) {
      if (!hidden[i] && i % 3 === 1) {
        hidden[i] = true;
        n += 1;
      }
    }
  }
  return hidden;
}

/** Round 3: only the first letter of every word (its punctuation stays). */
export function firstLetterOnly(word: string): string {
  const match = /^([^A-Za-z0-9]*)([A-Za-z0-9])(.*?)([^A-Za-z0-9]*)$/.exec(word);
  if (!match) return word;
  return `${match[1]}${match[2]}${"·".repeat(Math.min(Math.max(match[3].length, 0), 2))}${match[4]}`;
}

/** m:ss for the timer. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
