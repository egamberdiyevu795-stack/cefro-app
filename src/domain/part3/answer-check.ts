import { heardPhrase, normaliseWords } from "@/domain/part2/speech-match";

/*
 * Part 3 lessons 3 and 4: the free checks (no AI, nothing sent). They read what the browser's speech check heard, or what
 * the student ticked where there is no speech recognition. Pure, so they are unit-tested.
 */

const words = (text: string): string[] => normaliseWords(text);

/** A reason was given: "because" or "which means" (lesson 3.3 and 4.4). */
export const hasReason = (heard: string): boolean => heardPhrase(heard, "because") || heardPhrase(heard, "which means");

/** How many reasons were given ("because" and "which means" each count every time they are said). */
export function reasonCount(heard: string): number {
  const text = ` ${words(heard).join(" ")} `;
  const count = (phrase: string) => text.split(` ${phrase} `).length - 1;
  return count("because") + count("which means");
}

/** Lesson 3.3: one point turned into a sentence. */
export interface PointCheck {
  /** More words than the point itself (and not just the point's own words). */
  full: boolean;
  reason: boolean;
  /** Only the point's words were said: the screen's text read back. */
  onlyPoint: boolean;
}

export function checkPoint(heard: string, point: string): PointCheck {
  const said = words(heard);
  const own = new Set(words(point));
  const novel = said.filter((w) => !own.has(w)).length;
  const onlyPoint = said.length > 0 && novel <= 1;
  return { full: said.length > own.size && !onlyPoint, reason: hasReason(heard), onlyPoint };
}

/** Lesson 4.4: the four checks of the whole answer. */
export interface AnswerChecks {
  both: boolean;
  reasons: boolean;
  conclusion: boolean;
  own: boolean;
}

/** The share of an answer's words (3+ letters) that are not on the card: low = the screen's words read back. */
export function novelShare(heard: string, cardText: string): number {
  const card = new Set(words(cardText));
  const said = words(heard).filter((w) => w.length >= 3);
  if (said.length === 0) return 0;
  return said.filter((w) => !card.has(w)).length / said.length;
}

/** Below this share of own words the answer repeats the screen ("Ekrandagi gaplar takrorlandi"). */
export const OWN_SHARE = 0.4;
/** An answer shorter than this many words has not said enough to judge its own words. */
export const OWN_MIN_WORDS = 15;

/** Heard, long enough to judge, and mostly the card's own words. */
export const isRepeated = (heard: string, cardText: string): boolean => words(heard).length >= OWN_MIN_WORDS && novelShare(heard, cardText) < OWN_SHARE;

export function checkAnswer(heard: string, cardText: string): AnswerChecks {
  const longEnough = words(heard).length >= OWN_MIN_WORDS;
  return {
    both: heardPhrase(heard, "on the other hand"),
    reasons: reasonCount(heard) >= 2,
    conclusion: heardPhrase(heard, "taking everything"),
    own: longEnough && novelShare(heard, cardText) >= OWN_SHARE,
  };
}

/** Lesson 4.5: the other side's conclusion: its side word and "because" heard. */
export const checkConclusion = (heard: string, side: "advantages" | "disadvantages"): boolean => heardPhrase(heard, side) && heardPhrase(heard, "because");

export const otherSide = (side: "advantages" | "disadvantages"): "advantages" | "disadvantages" => (side === "advantages" ? "disadvantages" : "advantages");

/**
 * What lesson 4 keeps (lesson answers are short ids: letters, digits, - and _ only, so nothing the student said is stored):
 *   p3-4-prep    "<a|d>-f<for picks>-a<against picks>[-auto]"  side chosen, points ticked (0-2 each), -auto = the minute ran out
 *   p3-4-answer  "t<seconds>-k<peeks>-h<1|0>-b<0|1>-r<0|1>-c<0|1>-o<0|1>-x<0|1>[-n<reasons>]"  the take (x1 = repeats the screen, n = reasons heard) (h1 = heard by the browser) and its four checks
 *   p3-4-result  the same as p3-4-answer after the student's own ticks (where nothing could be heard); lesson 6 reads this one
 *   p3-4-flip    "ok" | "no"  the other side's conclusion
 *   Lesson 6 keeps the same shapes: p3-6-<1|2|3>-prep, p3-6-<n>-answer, p3-6-<n>-result.
 */
export interface Lesson4Take {
  seconds: number;
  peeks: number;
  heard: boolean;
  checks: AnswerChecks;
  /** The answer repeats the screen's words (heard, long enough, little of its own): the "Ekrandagi gaplar takrorlandi" hint. */
  repeated: boolean;
  /** How many reasons were heard ("because" / "which means"); only where the browser heard the answer. Lesson 6 shows it next to lesson 4's. */
  reasonCount?: number;
}

export const encodeTake = (t: Lesson4Take): string =>
  `t${Math.round(t.seconds)}-k${t.peeks}-h${t.heard ? 1 : 0}-b${+t.checks.both}-r${+t.checks.reasons}-c${+t.checks.conclusion}-o${+t.checks.own}-x${t.repeated ? 1 : 0}${t.reasonCount === undefined ? "" : `-n${Math.min(99, t.reasonCount)}`}`;

export function decodeTake(id: string | undefined): Lesson4Take | null {
  const m = /^t(\d+)-k(\d+)-h([01])-b([01])-r([01])-c([01])-o([01])-x([01])(?:-n(\d+))?$/.exec(id ?? "");
  if (!m) return null;
  return { seconds: Number(m[1]), peeks: Number(m[2]), heard: m[3] === "1", checks: { both: m[4] === "1", reasons: m[5] === "1", conclusion: m[6] === "1", own: m[7] === "1" }, repeated: m[8] === "1", ...(m[9] !== undefined && { reasonCount: Number(m[9]) }) };
}

export const takePassed = (t: Lesson4Take | null): boolean => !!t && t.checks.both && t.checks.reasons && t.checks.conclusion && t.checks.own;

export interface Lesson4Prep {
  side: "advantages" | "disadvantages";
  forPicks: number[];
  againstPicks: number[];
  auto: boolean;
}

export const encodePrep = (p: Lesson4Prep): string => `${p.side === "advantages" ? "a" : "d"}-f${p.forPicks.join("")}-a${p.againstPicks.join("")}${p.auto ? "-auto" : ""}`;

export function decodePrep(id: string | undefined): Lesson4Prep | null {
  const m = /^([ad])-f([0-2]*)-a([0-2]*)(-auto)?$/.exec(id ?? "");
  if (!m) return null;
  const nums = (s: string) => s.split("").map(Number);
  return { side: m[1] === "a" ? "advantages" : "disadvantages", forPicks: nums(m[2]), againstPicks: nums(m[3]), auto: !!m[4] };
}

/** Which hints lesson 4.4 shows (each a title with an opening explanation). */
export type HintId = "short" | "noConclusion" | "oneSide" | "repeated";
export function hintsFor(take: Lesson4Take): HintId[] {
  const out: HintId[] = [];
  if (take.seconds < 90) out.push("short");
  if (take.seconds > 120 && !take.checks.conclusion) out.push("noConclusion");
  if (!take.checks.both) out.push("oneSide");
  if (take.repeated) out.push("repeated");
  return out;
}
