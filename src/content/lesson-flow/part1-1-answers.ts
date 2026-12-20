import { BANK, type BankQuestion } from "./part1-1-bank";
import { STRUCTURES, type Facts } from "./part1-1-pieces";

/*
 * Part 1.1 lesson 4: the student's own answers, built from the sentence bank. Pure data and helpers, no React.
 * A built answer = one sentence per formula part (the first preselected) + the student's facts for the slots of the chosen
 * sentences. What the student types never leaves this browser tab (session storage, see Part11Pieces); only the three
 * picks (digits) are saved with the lesson progress.
 */

/** Part 1 = home + first teacher (questions 1, 2, 3, 4, 8). Part 2 = daily life + food (5, 6, 7, 10, 9). */
export const ANSWER_PARTS: readonly [readonly number[], readonly number[]] = [
  [1, 2, 3, 4, 8],
  [5, 6, 7, 10, 9],
];
export const ANSWER_ORDER: readonly number[] = [...ANSWER_PARTS[0], ...ANSWER_PARTS[1]];
export const bankQuestion = (n: number): BankQuestion => BANK.find((q) => q.n === n)!;

/** Javob, Tafsilot, Fikr: the names of the three formula parts in the sentence bank. */
export const BANK_PARTS = ["Javob", "Tafsilot", "Fikr"] as const;

export type Pick3 = [0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2];
export interface MyAnswer {
  picks: Pick3;
  /** The student's words by slot (the slot's example in lower case is the key). */
  slots: Record<string, string>;
  /** Question 8: the first teacher is a man (he / him); default she / her. */
  he?: boolean;
}
export const newAnswer = (): MyAnswer => ({ picks: [0, 0, 0], slots: {} });

export type Seg = { kind: "text" | "bold" | "slot"; text: string };

/** A bank sentence cut into plain text, **bold** structures and {slots}. */
export function segments(sentence: string): Seg[] {
  const out: Seg[] = [];
  for (const piece of sentence.split(/(\*\*[^*]*\*\*|\{[^}]*\})/)) {
    if (!piece) continue;
    if (piece.startsWith("**")) out.push({ kind: "bold", text: piece.slice(2, -2) });
    else if (piece.startsWith("{")) out.push({ kind: "slot", text: piece.slice(1, -1) });
    else out.push({ kind: "text", text: piece });
  }
  return out;
}

const PRONOUNS: Record<string, [string, string]> = { she: ["she", "he"], her: ["her", "him"] };
export const isPronounSlot = (example: string) => example.toLowerCase() in PRONOUNS;
export const slotKey = (example: string) => example.toLowerCase();

/** The pronoun for a she / her slot, in the slot's capitals. */
export function pronoun(example: string, he: boolean | undefined): string {
  const [she, him] = PRONOUNS[example.toLowerCase()];
  const word = he ? him : she;
  return example[0] === example[0].toUpperCase() ? word[0].toUpperCase() + word.slice(1) : word;
}

export const chosen = (q: BankQuestion, a: MyAnswer): string[] => q.parts.map((p, i) => p[a.picks[i]]);

export interface SlotInput {
  key: string;
  /** Sherbek's words. */
  example: string;
  /** The formula part (0–2) of the first chosen sentence that uses it. */
  part: number;
}
/** The inputs the chosen sentences need: one per distinct fact (pronouns have none: a he / she choice covers them). */
export function slotInputs(q: BankQuestion, a: MyAnswer): SlotInput[] {
  const seen = new Set<string>();
  const out: SlotInput[] = [];
  chosen(q, a).forEach((sentence, part) => {
    for (const s of segments(sentence)) {
      if (s.kind !== "slot" || isPronounSlot(s.text) || seen.has(slotKey(s.text))) continue;
      seen.add(slotKey(s.text));
      out.push({ key: slotKey(s.text), example: s.text, part });
    }
  });
  return out;
}
export const hasPronoun = (q: BankQuestion, a: MyAnswer): boolean => chosen(q, a).some((s) => segments(s).some((x) => x.kind === "slot" && isPronounSlot(x.text)));

/** Every input of the chosen sentences holds the student's words. */
export const answerComplete = (q: BankQuestion, a: MyAnswer): boolean => slotInputs(q, a).every((s) => a.slots[s.key]?.trim());

/** What a slot shows: the student's words, else Sherbek's (so a lost session still reads as an answer). */
export function slotText(s: Seg, a: MyAnswer): string {
  if (isPronounSlot(s.text)) return pronoun(s.text, a.he);
  return a.slots[slotKey(s.text)]?.trim() || s.text;
}

/**
 * A student often types the whole sentence into the field ("My home is a flat" for "My home is a {flat}"), which read as
 * "My home is a My home is a flat" (15 Dec recording). The opening they repeated (two words or more) is left out.
 */
export function withoutOpening(typed: string, before: string): string {
  const words = typed.trim().split(/\s+/);
  const opening = before.trim().split(/\s+/).filter(Boolean);
  const same = (a: string, b: string) => a.toLowerCase().replace(/[’‘]/g, "'").replace(/[.,!?]/g, "") === b.toLowerCase().replace(/[’‘]/g, "'").replace(/[.,!?]/g, "");
  if (opening.length < 2 || words.length <= opening.length || !opening.every((w, i) => same(w, words[i]))) return typed;
  return words.slice(opening.length).join(" ");
}

/** The three sentences with the slots filled; `mine` marks the student's words (brand chips). */
export type BuiltSeg = { kind: "text" | "bold" | "mine"; text: string };
/** One bank sentence with the student's words in it. */
export function buildSentence(sentence: string, a: MyAnswer): BuiltSeg[] {
  let before = "";
  return segments(sentence).map((s): BuiltSeg => {
    const seg: BuiltSeg = s.kind === "slot" ? { kind: "mine", text: withoutOpening(slotText(s, a), before) } : { kind: s.kind, text: s.text };
    before += seg.text;
    return seg;
  });
}
export const builtSentences = (q: BankQuestion, a: MyAnswer): BuiltSeg[][] =>
  chosen(q, a).map((sentence) => buildSentence(sentence, a));

const plain = (parts: BuiltSeg[]) => parts.map((p) => p.text).join("").replace(/\s+/g, " ").trim();
export const plainSentences = (q: BankQuestion, a: MyAnswer): string[] => builtSentences(q, a).map(plain);
export const plainAnswer = (q: BankQuestion, a: MyAnswer): string => plainSentences(q, a).join(" ");

/** Round 2: the bold structure words show only their first letters; the student's words and the plain words stay. */
export const firstLetters = (text: string): string => text.split(/\s+/).map((w) => (w ? w[0] + "…" : w)).join(" ");

/** The strong structures of the chosen sentences: the bold phrases of two words or more (all of them if none is that long). */
export function strongPhrases(q: BankQuestion, a: MyAnswer): string[] {
  const bold = chosen(q, a).flatMap((s) => segments(s).filter((x) => x.kind === "bold").map((x) => x.text.trim().toLowerCase()));
  const long = bold.filter((b) => b.split(/\s+/).length >= 2);
  return [...new Set(long.length > 0 ? long : bold)];
}

/** Lesson 3's typed facts that match this question's slots (by Sherbek's words), so they fill the inputs automatically. */
export function prefill(q: BankQuestion, a: MyAnswer, facts: Facts): MyAnswer {
  const byExample = new Map<string, string>();
  for (const s of STRUCTURES) for (const f of s.fields) if (facts[f.key]?.trim()) byExample.set(f.example.toLowerCase(), facts[f.key].trim());
  const slots = { ...a.slots };
  for (const input of slotInputs(q, a)) if (!slots[input.key] && byExample.has(input.key)) slots[input.key] = byExample.get(input.key)!;
  return { ...a, slots };
}

/** The picks as a short id for the lesson progress ("p012"); the student's words are never in it. */
export const encodePicks = (picks: Pick3): string => `p${picks.join("")}`;
export function decodePicks(id: string | undefined): Pick3 | null {
  const m = /^p([0-2])([0-2])([0-2])$/.exec(id ?? "");
  return m ? ([Number(m[1]), Number(m[2]), Number(m[3])] as Pick3) : null;
}

/* ───────────────────────── one timed answer: the result codes ───────────────────────── */

export interface AnswerResult {
  /** The first sentence answered the question (its key words heard in the first 5 seconds). */
  first: boolean;
  /** A strong structure was heard. */
  strong: boolean;
  /** Times the student looked at the answer or the structures. */
  peeks: number;
}
export const encodeResult = (r: AnswerResult): string => `f${+r.first}s${+r.strong}k${Math.min(9, r.peeks)}`;
export function decodeResult(id: string | undefined): AnswerResult | null {
  const m = /^f([01])s([01])k(\d)$/.exec(id ?? "");
  return m ? { first: m[1] === "1", strong: m[2] === "1", peeks: Number(m[3]) } : null;
}
/** A hidden round: one result per question of the part, in the part's order. */
export const encodeHidden = (rs: readonly AnswerResult[]): string => rs.map(encodeResult).join("-");
export function decodeHidden(id: string | undefined): AnswerResult[] | null {
  const parts = (id ?? "").split("-").map(decodeResult);
  return parts.length === 5 && parts.every((p): p is AnswerResult => !!p) ? parts : null;
}
/** 4.4 / 4.5: every row ✓ ✓ and no peek. */
export const hiddenPassed = (id: string | undefined): boolean => !!decodeHidden(id)?.every((r) => r.first && r.strong && r.peeks === 0);
