import { tokenize } from "@/domain/evaluation/multilevel/prompt-overlap";
import { BETTER_WORDS, checkPicture, followOpenings, PATTERNS, said, type FollowQuestion } from "@/content/lesson-flow/part1-2-pieces";
import type { Detection, Detector, ShortcutInput, ShortcutId } from "./types";

/*
 * The detectors, one per row of the plan's “Shortcut by weakness” table. Each is pure and reads only what an attempt
 * already stores: question statuses (and the evidence the evaluator quoted for each), the band-score caps and levels,
 * the transcript and the recording length. Precision over coverage (decided 6 Dec): a detector returns null unless its
 * signal is clear; when unsure the result keeps the generic biggest fix.
 *
 * A detector that has not been marked right on 9 of 10 stored attempts by Umid is not shown to students
 * (approval.ts); `scripts/shortcut-review.ts` produces the sheet he marks.
 */

/** Speech this long (milliseconds) counts as “ran to the end of the 2 minutes” (Part 2: 1:50). */
export const RAN_OUT_MS = 110_000;
/** Part 2 speech shorter than this is too short for three questions plus the middle. */
export const SHORT_MS = 90_000;
/** Part 3: the 2-minute answer; this much speech counts as “near 2:00”. */
export const NEAR_END_MS = 110_000;

const NOT_ANSWERED = new Set(["missing", "minimal", "off_topic"]);
/** First-person story words: the answer to a general-opinion question should not be about “I … that day”. */
const STORY = /\b(i|my|me|we|our|that day)\b/i;

export function mmss(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
export function lastSentence(text: string): string {
  const parts = text.trim().split(/(?<=[.!?])\s+/).filter(Boolean);
  return (parts[parts.length - 1] ?? text).trim();
}
export function firstSentence(text: string): string {
  const match = text.trim().match(/^.*?[.!?](\s|$)/);
  return (match ? match[0] : text).trim();
}
const clip = (text: string, max = 140): string => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

const questionOf = (input: ShortcutInput, id: number) => input.ml?.assessment.questions.find((q) => q.id === id);

/* ───────────────────────────────────────── Part 1.1 ───────────────────────────────────────── */

/** 1.1: a question not answered, or answered in one bare sentence (status missing, minimal or off topic). */
const p11Unanswered: Detector = (input) => {
  if (input.part !== "1.1" || !input.ml || input.ml.scoring.zero_reason) return null;
  const q = input.ml.assessment.questions.find((x) => NOT_ANSWERED.has(x.status));
  if (!q) return null;
  const quote = q.evidence.trim() || input.prompts[q.id - 1] || `${q.id}`;
  return { quote: clip(quote), evidence: `Q${q.id} status ${q.status}` };
};

/** Words that open a direct answer: “Yes, …”, “I think …”: a first sentence that starts so answers, whatever its words. */
const DIRECT_OPENERS = /^(yes|no|yeah|sure|of course|i (think|like|love|prefer|usually|often|live|am|do|don't|have|can|would)|it depends|my (favourite|favorite|name)|well)\b/i;

/** 1.1: the first sentence of an answer that has a reason or detail does not answer what was asked. */
const p11FirstSentence: Detector = (input) => {
  if (input.part !== "1.1" || !input.ml || input.ml.scoring.zero_reason) return null;
  for (const q of input.ml.assessment.questions) {
    if (q.status !== "on_topic" && q.status !== "partial") continue;
    const first = firstSentence(q.evidence);
    const prompt = input.prompts[q.id - 1];
    if (!first || !prompt || first.split(/\s+/).length < 4 || DIRECT_OPENERS.test(first)) continue;
    const asked = new Set(tokenize(prompt));
    const said = tokenize(first);
    if (said.some((w) => asked.has(w))) continue;
    return { quote: clip(first), evidence: `Q${q.id} first sentence shares no content word with the question` };
  }
  return null;
};

/** 1.1: language at the target level A2, not above (cap 4): grammar or vocabulary at A2. */
const p11LanguageA2: Detector = (input) => {
  if (input.part !== "1.1" || !input.ml || input.ml.scoring.zero_reason) return null;
  const { language_level, language_cap } = input.ml.scoring;
  if (language_level !== "A2") return null;
  const f = input.ml.assessment.features;
  const weak = (["grammar", "vocabulary"] as const).filter((k) => f[k].level === "A2" || f[k].level === "A1");
  if (!weak.length) return null;
  const evidence = f[weak[0]].evidence[0] ?? "";
  return { quote: clip(evidence || firstSentence(input.transcript)), evidence: `language ${language_level} (cap ${language_cap}); ${weak.join(" + ")} at A2 or below` };
};

/* ───────────────────────────────────────── Part 1.2 ───────────────────────────────────────── */

/** 1.2: Question 4 (the pictures) did not describe both: the evaluator marked it partial, or the free check misses “first … second”. */
const p12OnePicture: Detector = (input) => {
  if (input.part !== "1.2" || !input.ml || input.ml.scoring.zero_reason) return null;
  const q = questionOf(input, 1);
  if (!q || !q.evidence.trim()) return null;
  if (q.status === "partial" || (q.status === "on_topic" && !checkPicture(q.evidence).both)) {
    return { quote: clip(q.evidence.trim()), evidence: `Q4 status ${q.status}; both pictures said: ${checkPicture(q.evidence).both}` };
  }
  return null;
};

/** 1.2: Question 4 answered, but none of the lesson's better words (Oddiy → yaxshiroq) and no comparison word. */
const p12BetterWords: Detector = (input) => {
  if (input.part !== "1.2" || !input.ml || input.ml.scoring.zero_reason) return null;
  const q = questionOf(input, 1);
  if (!q || q.status === "missing" || !q.evidence.trim()) return null;
  const better = BETTER_WORDS.filter((w) => said(q.evidence, w.better)).length;
  const compares = said(q.evidence, "in contrast") || said(q.evidence, "whereas") || said(q.evidence, "while") || said(q.evidence, "than");
  if (better > 0 || compares) return null;
  return { quote: clip(q.evidence.trim()), evidence: `Q4 better words ${better}; no comparison word` };
};

/** 1.2: Question 5 or 6 answered without the opening of its pattern (sabab, tanlash, o’zim). */
const p12WrongTemplate: Detector = (input) => {
  if (input.part !== "1.2" || !input.ml || input.ml.scoring.zero_reason) return null;
  for (const id of [2, 3]) {
    const q = questionOf(input, id);
    const prompt = input.prompts[id - 1];
    if (!q || !prompt || q.status === "missing" || !q.evidence.trim()) continue;
    const kind = followKindOf(prompt);
    if (!kind) continue;
    const openings = followOpenings({ text: prompt, short: prompt, type: kind, ...(/\b(advantages?|benefits?)\b/i.test(prompt) ? { afzallik: true as const } : {}) } satisfies FollowQuestion);
    if (openings.some((o) => said(q.evidence, o))) continue;
    return { quote: clip(q.evidence.trim()), evidence: `Q${id + 3} is a ${kind} question; the opening “${PATTERNS.find((p) => p.key === kind)!.opening}” was not said` };
  }
  return null;
};

/** What kind of qo’shimcha savol a question is, from its first words (the three patterns of 1.2 lesson 3). */
function followKindOf(prompt: string): "sabab" | "tanlash" | "ozim" | null {
  const p = prompt.trim().toLowerCase();
  if (/^(why|what are the (reasons|advantages|benefits|disadvantages)|what is the (reason|advantage|benefit))\b/.test(p)) return "sabab";
  if (/\bor\b/.test(p) && /^(do you prefer|would you rather|which|is it better)/.test(p)) return "tanlash";
  if (/^(when did you|when was the last|what did you last|have you ever)\b/.test(p)) return "ozim";
  return null;
}

/* ───────────────────────────────────────── Part 2 ───────────────────────────────────────── */

const q3Time: Detector = (input) => {
  if (input.part !== "2" || !input.ml || input.ml.scoring.zero_reason) return null;
  const q3 = questionOf(input, 3);
  const text = input.transcript.trim();
  if (!q3 || !NOT_ANSWERED.has(q3.status) || input.durationMs < RAN_OUT_MS || !text) return null;
  return { quote: lastSentence(text), evidence: `Q3 ${q3.status}; speech ${mmss(input.durationMs)}` };
};

/** Q3 answered with the student's own story: only when the card's Q3 is tagged general (decided 6 Dec). */
const q3Story: Detector = (input) => {
  if (input.part !== "2" || !input.ml || input.ml.scoring.zero_reason || input.q3Kind !== "general") return null;
  const q3 = questionOf(input, 3);
  const said = q3?.evidence.trim() ?? "";
  if (!q3 || !NOT_ANSWERED.has(q3.status) || !said || !STORY.test(said)) return null;
  return { quote: said, evidence: `Q3 ${q3.status} on a general card; first-person words in what was said for Q3` };
};

const q1Details: Detector = (input) => {
  if (input.part !== "2" || !input.ml || input.ml.scoring.zero_reason) return null;
  const q1 = questionOf(input, 1);
  const text = input.transcript.trim();
  if (!q1 || !NOT_ANSWERED.has(q1.status) || !text) return null;
  return { quote: firstSentence(text), evidence: `Q1 ${q1.status}` };
};

const q2Missing: Detector = (input) => {
  if (input.part !== "2" || !input.ml || input.ml.scoring.zero_reason) return null;
  const q2 = questionOf(input, 2);
  const text = input.transcript.trim();
  if (!q2 || !NOT_ANSWERED.has(q2.status) || q2.status === "off_topic" || !text) return null;
  return { quote: q2.evidence.trim() || lastSentence(text), evidence: `Q2 ${q2.status}` };
};

const tooShort: Detector = (input) => {
  if (input.part !== "2" || !input.ml || input.ml.scoring.zero_reason) return null;
  // A missed question is the more specific problem: the Biggest fix already names it, so “too short” stays quiet.
  if (input.ml.scoring.biggest_fix.kind === "question_coverage") return null;
  if (!(input.durationMs > 0 && input.durationMs < SHORT_MS)) return null;
  return { quote: `${mmss(input.durationMs)} / 2:00`, evidence: `speech ${mmss(input.durationMs)} (under ${mmss(SHORT_MS)})` };
};

/** Q1 or Q2 off topic inside a long answer: the story does not fit the card. */
const storyOffCard: Detector = (input) => {
  if (input.part !== "2" || !input.ml || input.ml.scoring.zero_reason) return null;
  if (input.durationMs < SHORT_MS) return null;
  const q = [1, 2].map((id) => questionOf(input, id)).find((x) => x?.status === "off_topic");
  if (!q) return null;
  return { quote: clip(q.evidence.trim() || firstSentence(input.transcript)), evidence: `Q${q.id} off_topic in a ${mmss(input.durationMs)} answer` };
};

/** Language at B1 (cap 2): the language, not the topic, holds the band. */
const languageB1: Detector = (input) => {
  if (input.part !== "2" || !input.ml || input.ml.scoring.zero_reason) return null;
  if (input.ml.scoring.language_level !== "B1" || input.ml.scoring.language_cap > input.ml.scoring.topic_cap) return null;
  const f = input.ml.assessment.features;
  const quote = f.vocabulary.evidence[0] ?? f.grammar.evidence[0] ?? firstSentence(input.transcript);
  return { quote: clip(quote), evidence: `language B1 (cap ${input.ml.scoring.language_cap}); topic cap ${input.ml.scoring.topic_cap}` };
};

/* ───────────────────────────────────────── Part 3 ───────────────────────────────────────── */

const p3OneSide: Detector = (input) => {
  if (input.part !== "3" || !input.q8 || input.q8.scoring.zero_reason) return null;
  if (input.q8.scoring.coverage !== "one_side") return null;
  const s = input.q8.scoring.sides;
  return { quote: clip(firstSentence(input.transcript)), evidence: `coverage one_side (for ${s.for.covered}, against ${s.against.covered})` };
};

const p3ReadsPrompts: Detector = (input) => {
  if (input.part !== "3" || !input.q8 || input.q8.scoring.zero_reason) return null;
  const d = input.q8.scoring.dependence;
  if (d !== "reads_prompts" && d !== "heavily_dependent") return null;
  const span = input.q8.overlap.copied_spans[0] ?? "";
  return { quote: clip(span || firstSentence(input.transcript)), evidence: `dependence ${d}; copied ${Math.round(input.q8.overlap.copied_ratio * 100)}%` };
};

const INTRO = /\b(today|i('m| am) going to|i will (talk|speak|discuss)|let('s| us) (talk|discuss)|there are (two|some|several) sides|this is an? (interesting|important)|the (topic|question|statement) (is|of))\b/i;
const CONCLUSION = /\b(in conclusion|to (sum|conclude)|to sum up|overall|all in all|finally|in the end|to summari[sz]e|on balance|in my opinion|i (would|will) (choose|say)|i think (the|that|it))\b/i;

/** No introduction or no conclusion: the skeleton's keywords are missing from the opening or the ending of the transcript. */
const p3NoIntroConclusion: Detector = (input) => {
  if (input.part !== "3" || !input.q8 || input.q8.scoring.zero_reason) return null;
  const text = input.transcript.trim();
  if (!text || text.split(/\s+/).length < 60) return null;
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const head = sentences.slice(0, 2).join(" ");
  const tail = sentences.slice(-2).join(" ");
  const noIntro = !INTRO.test(head);
  const noConclusion = !CONCLUSION.test(tail);
  if (!noIntro && !noConclusion) return null;
  return {
    quote: clip(noIntro ? head : tail),
    evidence: `${noIntro ? "no introduction keyword in the first two sentences" : ""}${noIntro && noConclusion ? "; " : ""}${noConclusion ? "no conclusion keyword in the last two sentences" : ""}`,
  };
};

/** Never reached AGAINST in time: AGAINST not covered and the speech runs to about 2:00. */
const p3AgainstLate: Detector = (input) => {
  if (input.part !== "3" || !input.q8 || input.q8.scoring.zero_reason) return null;
  if (input.q8.scoring.sides.against.covered > 0 || input.durationMs < NEAR_END_MS) return null;
  return { quote: lastSentence(input.transcript), evidence: `against covered 0; speech ${mmss(input.durationMs)}` };
};

export const DETECTORS: Record<ShortcutId, Detector> = {
  p11_unanswered: p11Unanswered,
  p11_first_sentence: p11FirstSentence,
  p11_language_a2: p11LanguageA2,
  p12_one_picture: p12OnePicture,
  p12_better_words: p12BetterWords,
  p12_wrong_template: p12WrongTemplate,
  q3_time: q3Time,
  q3_story: q3Story,
  q1_details: q1Details,
  q2_missing: q2Missing,
  too_short: tooShort,
  story_off_card: storyOffCard,
  language_b1: languageB1,
  p3_one_side: p3OneSide,
  p3_reads_prompts: p3ReadsPrompts,
  p3_no_intro_conclusion: p3NoIntroConclusion,
  p3_against_late: p3AgainstLate,
};

export type { Detection };
