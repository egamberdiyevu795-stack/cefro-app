import type { Token } from "./rounds";
import { roundTokens } from "./rounds";
import { PASS_SHARE, matchShare } from "./speech-match";

/**
 * The START of the Part 2 answer (~15 s), as lesson 2 teaches it (plan: "Part 2, lesson 2 text"): four sentences, the same
 * for every topic. Only the topic word changes with the card; the five details are the student's own and never change.
 */
export const START_DETAIL_KEYS = ["exam", "year", "age", "place", "people"] as const;
export type StartDetailKey = (typeof START_DETAIL_KEYS)[number];
/** What the student has entered so far (any of the five may be missing or empty). */
export type StartDetails = Partial<Record<StartDetailKey, string>>;

export const EXAMS = ["IELTS", "CEFR"] as const;
/** Quick answers for "Qayerda" and "Kim bilan"; anything else is typed in English ("+ boshqa"). */
export const PLACE_CHIPS = ["home", "school", "my room"] as const;
export const PEOPLE_CHIPS = ["my parents", "my friends", "my teacher"] as const;

/** The topic word of the card the lesson uses ("Describe a very happy day"). */
export const START_TOPIC = "happy days";

/** One piece of a START sentence. `score` = a score line (green): the phrase examiners reward. */
export type StartPiece = { kind: "text"; text: string } | { kind: "score"; text: string } | { kind: "topic"; text: string; filled: boolean } | { kind: "detail"; key: StartDetailKey; text: string; filled: boolean };

const TEMPLATE: readonly string[] = [
  "==I have had many== {topic}, but this one is special for me.",
  "It was the day when I got my [exam] exam result.",
  "This happened in [year], when I was [age] years old.",
  "I was at [place] with [people] when I saw the result.",
];

/**
 * The four sentences as pieces. With `gaps: true` the topic and the details are left empty (the structure on its own);
 * otherwise they are filled from `topic` and `details` (a missing detail stays an empty gap).
 */
export function startSentences(topic: string, details: StartDetails, gaps = false): StartPiece[][] {
  return TEMPLATE.map((sentence) => {
    const out: StartPiece[] = [];
    const re = /==(.+?)==|\{topic\}|\[(\w+)\]/g;
    let last = 0;
    for (let m = re.exec(sentence); m; m = re.exec(sentence)) {
      if (m.index > last) out.push({ kind: "text", text: sentence.slice(last, m.index) });
      if (m[1] !== undefined) out.push({ kind: "score", text: m[1] });
      else if (m[2] !== undefined) {
        const key = m[2] as StartDetailKey;
        const value = gaps ? "" : (details[key] ?? "").trim();
        out.push({ kind: "detail", key, text: value, filled: value !== "" });
      } else out.push({ kind: "topic", text: gaps ? "" : topic, filled: !gaps });
      last = m.index + m[0].length;
    }
    if (last < sentence.length) out.push({ kind: "text", text: sentence.slice(last) });
    return out;
  });
}

/** A sentence as plain text (an empty gap reads as "…"). */
export const pieceText = (pieces: readonly StartPiece[]): string => pieces.map((p) => (("filled" in p && !p.filled) ? "…" : p.text)).join("");

/** The student's own words of a START (the topic and the details): these show in full in rounds 2 and 3. */
function personalWords(topic: string, details: StartDetails): Set<string> {
  const words = [topic, ...START_DETAIL_KEYS.map((k) => details[k] ?? "")].flatMap((v) => v.toLowerCase().split(/\s+/));
  return new Set(words.map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean));
}

/**
 * The words shown in each round (rounds.ts), each harder than the one before: 1 all words; 2 first letters (short words
 * and numbers in full); 3 every word fully hidden. The student's own words (topic and details) show in full in 2 and 3.
 */
export function startRoundTokens(sentences: readonly string[], round: 1 | 2 | 3, topic: string, details: StartDetails): Token[][] {
  const tokens = roundTokens(sentences, round);
  if (round === 1) return tokens;
  const personal = personalWords(topic, details);
  return tokens.map((sentence) =>
    sentence.map((t) => (personal.has(t.word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").toLowerCase()) ? { ...t, shown: t.word, hidden: false } : t)),
  );
}

/** After one try: a sentence passes once ~80% of its words were heard in order; passed sentences stay passed. */
export function sentencesPassed(sentences: readonly string[], passedBefore: readonly boolean[], heard: string): boolean[] {
  return sentences.map((s, i) => passedBefore[i] === true || matchShare(s, heard) >= PASS_SHARE);
}

/** From this many peeks over rounds 2 and 3, "Yana bir marta" is offered after round 3. */
export const MANY_PEEKS = 3;
export const manyPeeks = (total: number): boolean => total >= MANY_PEEKS;

export type StartDetailsResult = { ok: true; details: Record<StartDetailKey, string> } | { ok: false; problem: string };

/** Checks what the student entered (and what the server stores): all five, short, in English words and digits. */
export function parseStartDetails(input: unknown): StartDetailsResult {
  if (typeof input !== "object" || input === null) return { ok: false, problem: "Enter your details." };
  const raw = input as Record<string, unknown>;
  const text = (k: StartDetailKey) => (typeof raw[k] === "string" ? (raw[k] as string).trim().replace(/\s+/g, " ") : "");
  const exam = text("exam");
  if (!(EXAMS as readonly string[]).includes(exam)) return { ok: false, problem: "Choose IELTS or CEFR." };
  const year = text("year");
  if (!/^\d{4}$/.test(year) || Number(year) < 1990 || Number(year) > 2100) return { ok: false, problem: "Enter a year." };
  const age = text("age");
  if (!/^\d{1,2}$/.test(age) || Number(age) < 5 || Number(age) > 99) return { ok: false, problem: "Enter your age." };
  const words = /^[A-Za-z0-9][A-Za-z0-9 '’-]{0,38}[A-Za-z0-9]$|^[A-Za-z0-9]$/;
  const place = text("place");
  const people = text("people");
  if (!words.test(place)) return { ok: false, problem: "Write where in English." };
  if (!words.test(people)) return { ok: false, problem: "Write who with in English." };
  return { ok: true, details: { exam, year, age, place, people } };
}

/** Lessons 3 and 4 add three more details: the grade the student started English in, hours a day, and the university. */
export const EXTRA_DETAIL_KEYS = ["grade", "hours", "university", "medicine", "friend1"] as const;
export type ExtraDetailKey = (typeof EXTRA_DETAIL_KEYS)[number];
export type ExtraDetails = Partial<Record<ExtraDetailKey, string>>;

/** Quick answers (English words that go straight into the answer). */
export const GRADE_CHIPS = ["7th", "8th", "9th", "10th", "11th"] as const;
export const HOURS_CHIPS = ["1", "2", "3", "4"] as const;
export const UNIVERSITY_CHIP = "the university of my dreams";
export const MEDICINE_EXAMPLE = "medicine";

/** Chunks that can be marked for extra review (many peeks); the server still stores the marks. */
export const REVIEW_CHUNKS = ["start", "middle", "end"] as const;
export type ReviewChunk = (typeof REVIEW_CHUNKS)[number];
export type ReviewMarks = Partial<Record<ReviewChunk, boolean>>;

/** Checks the grade, hours and university the student entered (any subset); returns what is valid, or the first problem. */
export function parseExtraDetails(input: unknown): { ok: true; extras: ExtraDetails } | { ok: false; problem: string } {
  if (typeof input !== "object" || input === null) return { ok: false, problem: "Enter your details." };
  const raw = input as Record<string, unknown>;
  const text = (k: ExtraDetailKey) => (typeof raw[k] === "string" ? (raw[k] as string).trim().replace(/\s+/g, " ") : undefined);
  const extras: ExtraDetails = {};
  const grade = text("grade");
  if (grade !== undefined) {
    if (!/^(1[0-2]|[5-9])(th)$/.test(grade)) return { ok: false, problem: "Choose a grade." };
    extras.grade = grade;
  }
  const hours = text("hours");
  if (hours !== undefined) {
    if (!/^([1-9]|1[0-2])$/.test(hours)) return { ok: false, problem: "Choose the hours a day." };
    extras.hours = hours;
  }
  const university = text("university");
  if (university !== undefined) {
    if (!/^[A-Za-z0-9][A-Za-z0-9 '’,.&-]{0,58}[A-Za-z0-9]$|^[A-Za-z0-9]$/.test(university)) return { ok: false, problem: "Write the university in English." };
    extras.university = university;
  }
  const medicine = text("medicine");
  if (medicine !== undefined) {
    if (!/^[A-Za-z0-9][A-Za-z0-9 '’,.&-]{0,58}[A-Za-z0-9]$|^[A-Za-z0-9]$/.test(medicine)) return { ok: false, problem: "Write the subject in English." };
    extras.medicine = medicine;
  }
  const friend1 = text("friend1");
  if (friend1 !== undefined) {
    if (!/^[A-Za-z][A-Za-z '-]{0,38}$/.test(friend1)) return { ok: false, problem: "Write the name in English." };
    extras.friend1 = friend1;
  }
  if (Object.keys(extras).length === 0) return { ok: false, problem: "Nothing to save." };
  return { ok: true, extras };
}
