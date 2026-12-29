import { part11Question } from "@/content/speaking/part1/part1-1-bank";
import type { LessonContext } from "./types";
import { bankQuestion, ANSWER_ORDER } from "./part1-1-answers";
import { decodeTake11, type Take11 } from "./part1-1-pieces";
import type { Rule } from "./rules";

/*
 * Part 1.1 lessons 5 and 6: the exam-day rules, the practice sets and the final test. Pure data and helpers, no React.
 * Spec: docs/lessons/part1-1-screens.html on the spec branch (5.1, 5.2, 6.1–6.4). Everything is checked for free in the
 * browser; the answers are kept as short ids next to the lesson progress.
 */

/* ───────────────────────── lesson 5 · the rule cards (5.1) ───────────────────────── */

export interface Rule11 extends Rule {
  /** “Misolni tinglash” plays under this question. */
  question?: string;
}

export const PART11_RULES: readonly Rule11[] = [
  {
    id: "missing",
    icon: "layers",
    title: "Savol sizning 10 ta javobingizda yo’q",
    fix: "Formula: javob → tafsilot → sabab yoki fikr, va bitta tuzilma (masalan, “I used to…, but now…”)",
    words: "I used to…, but now…",
    consequence: null,
  },
  {
    id: "similar",
    icon: "quote",
    title: "Savol javobingizga o’xshaydi, lekin boshqacha (masalan, “What do you like about your hometown?”)",
    fix: "Tayyor javobni savolga moslang: birinchi gapni savolning so’zlari bilan boshlang (“What I like most about my hometown is…”)",
    words: "What I like most about my hometown is…",
    consequence: "Savolga mos kelmaydigan yodlangan javob = savolga javob yo’q",
    question: "What do you like about your hometown?",
  },
  {
    id: "unclear",
    icon: "info",
    title: "Savolni to’liq tushunmadingiz",
    fix: "Tushungan qismingizga javob bering, jim turmang",
    words: null,
    consequence: "Jimlik = javob yo’q",
  },
  {
    id: "blank",
    icon: "mic",
    title: "Hech narsa esga kelmadi",
    fix: "“Well, to be honest, I…” deb boshlang va eng oddiy javobni ayting",
    words: "Well, to be honest, I…",
    consequence: null,
  },
  {
    id: "finish",
    icon: "clock",
    title: "0:20 va hali gapiryapsiz",
    fix: "Oxirgi gapingizni ayting",
    words: null,
    consequence: null,
  },
  {
    id: "grammar",
    icon: "retry",
    title: "Grammatik xato qildingiz",
    fix: "Davom eting, qayta-qayta tuzatmang",
    words: null,
    consequence: "Ko’p tuzatish → vaqt ketadi",
  },
  {
    id: "prep",
    icon: "book",
    title: "5 soniyalik tayyorlanish",
    fix: "Faqat birinchi gapingizni o’ylang",
    words: null,
    consequence: null,
  },
  {
    id: "early",
    icon: "plus",
    title: "Erta tugatdingiz",
    fix: "“For example, …” bilan bitta misol qo’shing",
    words: "For example, …",
    consequence: null,
  },
];

/* ───────────────────────── lesson 6 · the three sets (6.2) ───────────────────────── */

/** Set 1 (Oson): hometown, weekends, favourite food: all three have an answer of the student's own from lesson 4. */
export const SET1_QUESTIONS: readonly number[] = [4, 6, 9];
/** Set 2 (O’rtacha): neighbourhood (new), evenings (the student's own), favourite season (new). */
export const SET2_QUESTIONS: readonly number[] = [20, 7, 19];
/** The final test leaves out the questions of sets 1–2. */
export const FINAL_AVOID: readonly number[] = [...SET1_QUESTIONS, ...SET2_QUESTIONS];

export const questionText = (n: number): string => part11Question(n)!.text;

const STOP = new Set(["tell", "about", "your", "what", "usually", "have", "does", "with", "when", "there", "that", "this", "much", "often", "time", "like", "any", "you", "the", "and", "who", "how", "do", "is", "are", "can"]);
/** The words the free check listens for in the first 5 seconds: the question's own key words (explicit for the ten of lesson 4). */
export function keyWords(n: number): string[] {
  if (ANSWER_ORDER.includes(n)) return [...bankQuestion(n).key];
  const words = questionText(n)
    .toLowerCase()
    .replace(/[^a-z ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP.has(w));
  return [...new Set(words)];
}

/** One answer of a set: the first sentence answered, how many of the 5 strong structures were heard, looks at the help, seconds. */
export interface SetAnswer {
  first: boolean;
  strong: number;
  peeks: number;
  seconds: number;
  /** The simple check (the free test, 29 Dec) only: Sabab and Misol heard or ticked. */
  reason?: boolean;
  example?: boolean;
}
export const encodeSetAnswer = (a: SetAnswer): string =>
  `f${+a.first}c${Math.min(5, a.strong)}k${Math.min(9, a.peeks)}t${Math.max(0, Math.min(99, Math.round(a.seconds)))}` +
  (a.reason === undefined && a.example === undefined ? "" : `r${+!!a.reason}e${+!!a.example}`);
export function decodeSetAnswer(id: string | undefined): SetAnswer | null {
  const m = /^f([01])c([0-5])k(\d)t(\d{1,2})(?:r([01])e([01]))?$/.exec(id ?? "");
  if (!m) return null;
  return { first: m[1] === "1", strong: Number(m[2]), peeks: Number(m[3]), seconds: Number(m[4]), ...(m[5] !== undefined && { reason: m[5] === "1", example: m[6] === "1" }) };
}
export const encodeSet = (as: readonly SetAnswer[]): string => as.map(encodeSetAnswer).join("-");
export function decodeSet(id: string | undefined): SetAnswer[] | null {
  const parts = (id ?? "").split("-").map(decodeSetAnswer);
  return parts.length === 3 && parts.every((p): p is SetAnswer => !!p) ? parts : null;
}

export const SET_IDS = { 1: "p11-6-s1", 2: "p11-6-s2", 3: "p11-6-final" } as const;

/** 6.4's honest milestone: all 3 answers had the answer first, and at least one strong structure was heard. */
export function finalPassed(final: readonly SetAnswer[] | null): boolean {
  return !!final && final.every((a) => a.first) && final.some((a) => a.strong > 0);
}
export const lesson6Passed = (ctx: Pick<LessonContext, "answers">): boolean => finalPassed(decodeSet(ctx.answers[SET_IDS[3]]));

/** The lesson 2 answer (the cold take), for the side-by-side result; null when lesson 2 was skipped (1-day plan). */
/**
 * Lesson 2's cold answer. Lesson 6 is a different lesson, so its own answers do not hold it: it comes from the finished
 * lessons kept in this browser (P1.1-B7: the side-by-side table had no lesson 2 column).
 */
export const baselineOf = (ctx: Pick<LessonContext, "answers" | "finished">): Take11 | null =>
  decodeTake11(ctx.answers["p11-2-base"] ?? ctx.finished?.["part-1-1-lesson-2"]?.["p11-2-base"]);
export const FINAL_HINT_SECONDS = 15;
