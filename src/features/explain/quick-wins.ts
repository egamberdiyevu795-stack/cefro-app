import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { Q8Result } from "@/domain/evaluation/q8/result";
import { EXAM_PART_IDS, type ExamPartId } from "@/domain/speaking/exam-part";
import { QUICK_WIN_IDS, QUICK_WIN_TEXT, fillQuickWin, type QuickWinId } from "./quick-win-copy";
import type { CapKind, PartAnalysis } from "./types";

/*
 * Quick wins (docs/quick-wins.md, decided 8 Dec): a mistake about what the exam requires, fixable in minutes. Two sources,
 * deterministic first:
 *   - "data": read from what the scoring already stores (Part 2: a question not answered; Part 3: a side below two points, the
 *     prompts read aloud). No AI call.
 *   - "ai": one extra text-only call per scored part picked ids from a closed list and quoted the transcript verbatim
 *     (server/quick-wins). Stored next to the attempt; this file only reads it back.
 * The student sees Umid's approved sentence for the id (quick-win-copy.ts) plus their own quote. This file never writes
 * Uzbek: it only picks ids and fills {n}, {for}, {against}. Pure and browser-safe.
 */

export const WEAKNESSES = ["grammar_range", "vocabulary", "fluency", "cohesion"] as const;
export type Weakness = (typeof WEAKNESSES)[number];

/** The ids a part may have, in the order the spec lists them. */
export const PART_QUICK_WINS: Record<ExamPartId, readonly QuickWinId[]> = {
  "1.1": ["QW-11-SHORT", "QW-11-NOREASON", "QW-11-OFFQ"],
  "1.2": ["QW-12-NOCOMPARE", "QW-12-FOLLOWSHORT", "QW-12-CUT"],
  "2": ["QW-2-MISSQ", "QW-2-Q3STORY", "QW-2-NOQ3TIME"],
  "3": ["QW-3-READ", "QW-3-SIDES", "QW-3-NOLINKERS", "QW-3-NOOPINION"],
};

/** Found from data the scoring already has: the model is never asked about these. */
export const DATA_QUICK_WINS: ReadonlySet<QuickWinId> = new Set<QuickWinId>(["QW-2-MISSQ", "QW-3-SIDES", "QW-3-READ"]);

/** The ids the extra call may return for a part: its own, minus the ones read from data. */
export function aiQuickWinsOf(part: ExamPartId): readonly QuickWinId[] {
  return PART_QUICK_WINS[part].filter((id) => !DATA_QUICK_WINS.has(id));
}

/** The cap an id belongs to: what lifting the mistake lifts. Structure caps are free points; language is the slow one. */
export const QUICK_WIN_CAP: Record<QuickWinId, CapKind> = {
  "QW-11-SHORT": "questions",
  "QW-11-NOREASON": "questions",
  "QW-11-OFFQ": "questions",
  "QW-12-NOCOMPARE": "questions",
  "QW-12-FOLLOWSHORT": "questions",
  "QW-12-CUT": "questions",
  "QW-2-MISSQ": "questions",
  "QW-2-Q3STORY": "questions",
  "QW-2-NOQ3TIME": "questions",
  "QW-3-READ": "prompt_reading",
  "QW-3-SIDES": "coverage",
  "QW-3-NOLINKERS": "language",
  "QW-3-NOOPINION": "coverage",
};

/** What the extra call found, as stored next to the attempt (already validated: known ids, verbatim quotes). */
export interface StoredQuickWins {
  quickWins: { id: QuickWinId; quote: string; question?: number }[];
  weaknesses: Weakness[];
  /**
   * The teacher report (21 Dec): the main problem's better answer, in English: what the student could have said in place of
   * the quoted moment, at their level plus one step. Absent on attempts scored before it shipped.
   */
  better?: string;
  /**
   * The teacher report's own advice for the main problem, in Uzbek, written by the model in Umid's style (one line each).
   * Stored always, shown only with TEACHER_REPORT_AI_TEXT on, after Umid has approved samples; until then the card uses
   * his approved sentences.
   */
  advice?: { blocker: string; action: string };
}

export interface QuickWin {
  id: QuickWinId;
  part: ExamPartId;
  /** Umid's sentence for the id, with {n}, {for}, {against} filled. */
  text: string;
  /** The student's own words; null when there are none to quote (a question not answered at all). */
  quote: string | null;
  question: number | null;
  /** Band points the part gains if this mistake's cap is lifted (0 when another cap holds the same band, or for language). */
  gain: number;
  cap: CapKind;
  source: "data" | "ai";
}

export const isQuickWinId = (value: unknown): value is QuickWinId => typeof value === "string" && (QUICK_WIN_IDS as readonly string[]).includes(value);
export const isWeakness = (value: unknown): value is Weakness => typeof value === "string" && (WEAKNESSES as readonly string[]).includes(value);

/** Read back what is stored; null for anything that is not the stored shape (never throws on odd data). */
export function parseStoredQuickWins(value: unknown): StoredQuickWins | null {
  if (!value || typeof value !== "object") return null;
  const v = value as { quickWins?: unknown; weaknesses?: unknown };
  if (!Array.isArray(v.quickWins) || !Array.isArray(v.weaknesses)) return null;
  const quickWins: StoredQuickWins["quickWins"] = [];
  for (const item of v.quickWins) {
    if (!item || typeof item !== "object") continue;
    const { id, quote, question } = item as { id?: unknown; quote?: unknown; question?: unknown };
    if (!isQuickWinId(id) || typeof quote !== "string") continue;
    quickWins.push({ id, quote, ...(typeof question === "number" && Number.isInteger(question) && question > 0 ? { question } : {}) });
  }
  const out: StoredQuickWins = { quickWins, weaknesses: v.weaknesses.filter(isWeakness) };
  const { better, advice } = value as { better?: unknown; advice?: unknown };
  if (typeof better === "string" && better.trim()) out.better = better.trim();
  if (advice && typeof advice === "object") {
    const { blocker, action } = advice as { blocker?: unknown; action?: unknown };
    if (typeof blocker === "string" && blocker.trim() && typeof action === "string" && action.trim()) out.advice = { blocker: blocker.trim(), action: action.trim() };
  }
  return out;
}

const clip = (text: string, max = 140): string => {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};

const NOT_ANSWERED = new Set(["missing", "off_topic", "minimal"]);

/** The band gain of lifting a cap kind alone, from the part's analysis: 0 when no such cap binds or another cap holds the same band. */
export function capGain(analysis: Pick<PartAnalysis, "band" | "binding">, kind: CapKind): number {
  const binding = analysis.binding.find((b) => b.kind === kind);
  return binding?.ifLifted != null ? Math.max(0, binding.ifLifted - analysis.band) : 0;
}

export interface QuickWinInput {
  part: ExamPartId;
  analysis: PartAnalysis;
  ml?: MultilevelResult | null;
  q8?: Q8Result | null;
  /** What the extra call stored; null when it did not run, failed, or the attempt is older than the feature. */
  stored?: StoredQuickWins | null;
  /** The student's words, to check a finding against. */
  transcript?: string | null;
}

/** The student gave a reason somewhere. */
export const REASON = /\b(because|since|the (main )?reason|that's why|that is why)\b/i;
const EXAMPLE = /\b(for example|for instance|such as)\b/i;
const LINKERS = /\b(on the one hand|on the other hand|firstly|secondly|moreover|furthermore|however|what's more|in addition|in contrast)\b/gi;
const OPINION = /\b(in my opinion|personally|i (strongly |really |firmly )?(believe|think)|from my point of view|taking everything into account)\b/i;

/** The questions an AI mistake is about; the others read their own data (`fromData`), so the model's guess is not used. */
const ABOUT_QUESTIONS: Partial<Record<QuickWinId, readonly number[]>> = { "QW-12-NOCOMPARE": [1], "QW-12-CUT": [1, 2, 3], "QW-2-Q3STORY": [3], "QW-2-NOQ3TIME": [3] };
const FROM_DATA_ONLY: ReadonlySet<QuickWinId> = new Set<QuickWinId>(["QW-11-SHORT", "QW-11-NOREASON", "QW-11-OFFQ", "QW-12-FOLLOWSHORT"]);

/**
 * Is the model's finding really what costs points in this answer (Umid, 29 Dec: better no advice than a needless one)?
 * Its cap must be the one that holds the score, the question it is about must be one the scoring did not count as fully
 * answered, and the student's own words must not show the opposite.
 */
function earned(id: QuickWinId, input: QuickWinInput): boolean {
  if (FROM_DATA_ONLY.has(id)) return false;
  if (!input.analysis.binding.some((b) => b.kind === QUICK_WIN_CAP[id])) return false;
  const about = ABOUT_QUESTIONS[id];
  if (about) return input.ml?.assessment.questions.some((q) => about.includes(q.id) && (q.status === "partial" || NOT_ANSWERED.has(q.status))) ?? false;
  const said = input.transcript ?? "";
  if (id === "QW-3-NOLINKERS") return (said.match(LINKERS)?.length ?? 0) < 3;
  if (id === "QW-3-NOOPINION") return !OPINION.test(said.trim().split(/\s+/).slice(-45).join(" "));
  return true;
}

/** Deterministic quick wins: only from data the scoring already has. */
function fromData(input: QuickWinInput): Omit<QuickWin, "gain" | "text">[] {
  const { part, ml, q8 } = input;
  const found: Omit<QuickWin, "gain" | "text">[] = [];
  const make = (id: QuickWinId, quote: string | null, question: number | null) => found.push({ id, part, quote, question, cap: QUICK_WIN_CAP[id], source: "data" });
  if ((part === "1.1" || part === "1.2") && ml && !ml.scoring.zero_reason) {
    // Umid, 29 Dec: "answer, reason, example" only for a question that was really answered too briefly, never as a habit.
    for (const q of ml.assessment.questions) {
      const said = q.evidence.trim();
      if (q.status === "missing") make("QW-2-MISSQ", null, q.id);
      else if (q.status === "off_topic") make(part === "1.1" ? "QW-11-OFFQ" : "QW-2-MISSQ", said ? clip(said) : null, q.id);
      else if (q.status === "minimal" && !(REASON.test(said) && EXAMPLE.test(said))) {
        if (part === "1.1") make("QW-11-NOREASON", said ? clip(said) : null, q.id);
        else if (q.id > 1) make("QW-12-FOLLOWSHORT", said ? clip(said) : null, q.id);
      }
    }
  }
  if (part === "2" && ml && !ml.scoring.zero_reason) {
    for (const q of ml.assessment.questions) {
      if (NOT_ANSWERED.has(q.status)) make("QW-2-MISSQ", q.evidence.trim() ? clip(q.evidence) : null, q.id);
    }
  }
  if (part === "3" && q8 && !q8.scoring.zero_reason) {
    const { for: pro, against } = q8.scoring.sides;
    if (pro.covered < 2 || against.covered < 2) make("QW-3-SIDES", null, null);
    if (q8.scoring.dependence !== "own_development") {
      const text = q8.assessment.prompt_dependence.evidence[0] ?? q8.overlap.copied_spans[0] ?? "";
      make("QW-3-READ", text.trim() ? clip(text) : null, null);
    }
  }
  return found;
}

const needsQuestion = (id: QuickWinId): boolean => QUICK_WIN_TEXT[id].includes("{n}");

function fill(item: Omit<QuickWin, "gain" | "text">, analysis: PartAnalysis): string {
  const sides = analysis.facts.sides;
  // Part 1.2's questions are 4, 5 and 6 on the student's screen.
  const n = item.question === null ? undefined : item.question + (item.part === "1.2" ? 3 : 0);
  return fillQuickWin(QUICK_WIN_TEXT[item.id], { n, for: sides?.for, against: sides?.against });
}

/** The ids' order of the spec's list, used to keep a stable order inside a tie. */
const ORDER = (id: QuickWinId): number => QUICK_WIN_IDS.indexOf(id);

/** Structure caps (free points) before language; then the spec's order. */
const structureFirst = (cap: CapKind): number => (cap === "language" ? 1 : 0);

/**
 * The part's quick wins, biggest point gain first (ties: structure before language, what the scoring counted before what the
 * model noticed, then the spec's order). A mistake read from
 * data and the same one found by the model are one. Q3 not answered because the time ran out ("QW-2-NOQ3TIME") stands in for
 * the plain "question 3 missed".
 */
export function detectQuickWins(input: QuickWinInput): QuickWin[] {
  const items = [...fromData(input)];
  const allowed = new Set(aiQuickWinsOf(input.part).filter((id) => earned(id, input)));
  for (const stored of input.stored?.quickWins ?? []) {
    if (!allowed.has(stored.id) || (needsQuestion(stored.id) && stored.question === undefined)) continue;
    if (items.some((i) => i.id === stored.id && i.question === (stored.question ?? null))) continue;
    items.push({ id: stored.id, part: input.part, quote: stored.quote.trim() ? stored.quote : null, question: stored.question ?? null, cap: QUICK_WIN_CAP[stored.id], source: "ai" });
  }
  const noTime = items.find((i) => i.id === "QW-2-NOQ3TIME");
  const kept = noTime ? items.filter((i) => !(i.id === "QW-2-MISSQ" && i.question === (noTime.question ?? 3))) : items;
  return kept
    .map((i): QuickWin => ({ ...i, text: fill(i, input.analysis), gain: capGain(input.analysis, i.cap) }))
    .sort((a, b) => b.gain - a.gain || structureFirst(a.cap) - structureFirst(b.cap) || Number(a.source === "ai") - Number(b.source === "ai") || ORDER(a.id) - ORDER(b.id) || (a.question ?? 0) - (b.question ?? 0));
}

/** What the extra call said about the language, for the lesson rule. */
export function weaknessesOf(stored: StoredQuickWins | null | undefined): Weakness[] {
  return stored?.weaknesses ?? [];
}

/**
 * The one quick win of a full mock: the biggest point gain from any part. Tie: structure before language, then exam order.
 * `toGoal`: a part still below the student's own score plan comes first, whatever the others gain (Umid, 28 Dec).
 * Null when none of them gains a point (27 Dec): a mistake in a part already at 5 of 5 must not lead the mock's advice.
 */
export function pickMockQuickWin(parts: readonly { part: ExamPartId; quickWins: readonly QuickWin[] }[], toGoal: (part: ExamPartId) => number = () => 0): QuickWin | null {
  const all = parts.flatMap((p) => p.quickWins).filter((q) => q.gain > 0);
  if (all.length === 0) return null;
  const below = (q: QuickWin) => (toGoal(q.part) > 0 ? 0 : 1);
  return [...all].sort((a, b) => below(a) - below(b) || b.gain - a.gain || structureFirst(a.cap) - structureFirst(b.cap) || EXAM_PART_IDS.indexOf(a.part) - EXAM_PART_IDS.indexOf(b.part) || ORDER(a.id) - ORDER(b.id))[0];
}
