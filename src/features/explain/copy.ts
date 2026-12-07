import type { CapKind } from "./types";

/*
 * Copy of the "why this score" explanation and the mock's "Sizning rejangiz" plan card (Umid, 6 Dec). The Uzbek lines
 * that Umid dictated are real ("Sizning rejangiz", "Nega 3, 4 emas?", "B2 gacha 4 ball", "Bu noto‘g‘ri", "Mashq
 * qilish"). Every other line is a PLACEHOLDER: an English draft behind a [TODO(Umid) U-nn] tag, never Uzbek written
 * by Claude. They are listed in the pull request.
 */
const todo = (n: number, text: string): string => `[TODO(Umid) U-${n}] ${text}`;

export const EXPLAIN_COPY = {
  /** The title of a part's explanation: the band asked about, and the one above it. */
  title: (band: number, above: number) => `Nega ${band}, ${above} emas?`,
  strengthsTitle: todo(50, "What you did well"),
  reasonsTitle: todo(51, "What cost points"),
  modelAnswer: todo(52, "Show a model answer"),
  modelAnswerHide: todo(52, "Hide the model answer"),
  wrongLink: "Bu noto‘g‘ri",
  wrongThanks: todo(53, "Thank you. We will check this call."),
  oneOffNote: todo(54, "One-off mistakes are in the list of errors below; they do not lower the language level by themselves."),
  /** "Tarafdor: 2 ✓ · Qarshi: 0 ✗": covered points per side, a tick from two points (Umid, 6 Dec, 360px review). */
  coverageCounts: (counts: { for: number; against: number }) => `Tarafdor: ${counts.for} ${counts.for >= 2 ? "✓" : "✗"} · Qarshi: ${counts.against} ${counts.against >= 2 ? "✓" : "✗"}`,
  /** The rule of each binding cap ("2 of 3 questions → at most 3"). */
  rule: {
    questions: (onTopic: number, count: number, cap: number) => todo(55, `${onTopic} of ${count} questions answered → at most ${cap}.`),
    coverage: (cap: number) => todo(56, `Not both sides covered with two points each → at most ${cap}.`),
    prompt_reading: (cap: number) => todo(57, `The points are read from the list → at most ${cap}.`),
    language: (level: string, cap: number) => todo(58, `Language at ${level} → at most ${cap}.`),
    zero: todo(59, "Too little to score → 0."),
  },
  /** A fix line when the result has no more specific one (no repeated error pattern, no focus line). */
  fixFallback: {
    questions: todo(60, "Answer every question, even with two sentences."),
    coverage: todo(61, "Cover two points from each list."),
    prompt_reading: todo(62, "Say each point in your own words, then give your reason."),
    language: todo(63, "Use the key phrases and structures of the lesson in every answer."),
  } satisfies Record<CapKind, string>,
  quoteLabels: {
    questions: todo(64, "What you said for this question"),
    coverage: todo(65, "How your answer began"),
    prompt_reading: todo(66, "Words copied from the list"),
    language: todo(67, "A mistake you repeated"),
  } satisfies Record<CapKind, string>,
  /** The ladder: what the band is by the rule without the binding caps; wording as a rule, not a promise. */
  ladder: {
    one: (without: number) => todo(68, `By the rule, without this cap the band can reach ${without}.`),
    several: todo(69, "Both caps hold the same band: lifting one alone changes nothing. Fix both."),
    allLifted: (without: number) => todo(70, `Without both caps the rule allows up to ${without}.`),
  },
  /** Mock plan card. */
  plan: {
    title: "Sizning rejangiz",
    /** One line for all the parts on target: "Part 1.1 · 1.2 · 2: maqsadda" (Umid, 6 Dec, 360px review). */
    goodParts: (parts: readonly string[]) => `Part ${parts.join(" · ")}: maqsadda`,
    nextLevel: (level: string, points: number) => `${level} gacha ${points} ball`,
    lessonsLink: (part: string) => todo(72, `All ${part} lessons`),
    stepLabel: (n: number) => todo(73, `Step ${n}`),
    possible: (from: number, to: number) => `${from} -> ${to} mumkin`,
    later: todo(74, "Later"),
    noBand: todo(75, "Not scored yet: no plan for this part."),
  },
} as const;
