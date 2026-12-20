/**
 * Part 1.1: the words a student typed into their own answers (lesson 3's facts, lesson 4's answers), kept with their
 * lesson progress so that the next day, or on another phone, they see their own words and not the sample person's. Pure:
 * checking and merging. The newer copy of each answer wins.
 */
export interface OwnAnswer {
  /** The three picked sentences: "012". */
  p: string;
  /** The student's words by slot. */
  s: Record<string, string>;
  he?: boolean;
  at: number;
}
export interface OwnWords {
  /** By question number, "1"–"10". */
  answers?: Record<string, OwnAnswer>;
  facts?: { v: Record<string, string>; at: number };
}

const MAX_KEY = 80;
const MAX_WORDS = 120;
const MAX_SLOTS = 30;
const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0 && v < 1e14;

function words(v: unknown): Record<string, string> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return {};
  const out: Record<string, string> = {};
  for (const [k, x] of Object.entries(v).slice(0, MAX_SLOTS)) {
    if (!k || k.length > MAX_KEY || k === "__proto__" || typeof x !== "string" || !x.trim()) continue;
    out[k] = x.replace(/[{}*]/g, "").slice(0, MAX_WORDS);
  }
  return out;
}

/** Stored or sent words, read leniently; undefined when there are none. */
export function parseOwn(v: unknown): OwnWords | undefined {
  if (typeof v !== "object" || v === null) return undefined;
  const o = v as { answers?: unknown; facts?: unknown };
  const answers: Record<string, OwnAnswer> = {};
  if (typeof o.answers === "object" && o.answers !== null) {
    for (const [q, x] of Object.entries(o.answers)) {
      const a = x as Partial<OwnAnswer> | null;
      if (!/^([1-9]|10)$/.test(q) || !a || typeof a.p !== "string" || !/^[0-2]{3}$/.test(a.p) || !isTime(a.at)) continue;
      answers[q] = { p: a.p, s: words(a.s), ...(typeof a.he === "boolean" && { he: a.he }), at: a.at };
    }
  }
  const f = o.facts as { v?: unknown; at?: unknown } | null | undefined;
  const facts = f && isTime(f.at) ? { v: words(f.v), at: f.at } : undefined;
  const any = Object.keys(answers).length > 0;
  return any || facts ? { ...(any && { answers }), ...(facts && { facts }) } : undefined;
}

export function mergeOwn(a: OwnWords | undefined, b: OwnWords | undefined): OwnWords | undefined {
  if (!a || !b) return a ?? b;
  const answers = { ...a.answers };
  for (const [q, x] of Object.entries(b.answers ?? {})) if (!answers[q] || x.at > answers[q].at) answers[q] = x;
  const facts = !a.facts ? b.facts : !b.facts || a.facts.at >= b.facts.at ? a.facts : b.facts;
  return { ...(Object.keys(answers).length > 0 && { answers }), ...(facts && { facts }) };
}

/** A copy sent by a browser whose clock may be ahead: never in the future, so a later save can still win. */
export function capOwn(own: OwnWords, now: number): OwnWords {
  return {
    ...(own.answers && { answers: Object.fromEntries(Object.entries(own.answers).map(([q, a]) => [q, { ...a, at: Math.min(a.at, now) }])) }),
    ...(own.facts && { facts: { ...own.facts, at: Math.min(own.facts.at, now) } }),
  };
}
