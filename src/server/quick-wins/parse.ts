import "server-only";
import { z } from "zod";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { aiQuickWinsOf, isWeakness, WEAKNESSES, type StoredQuickWins, type Weakness } from "@/features/explain/quick-wins";
import { QUICK_WIN_TEXT, type QuickWinId } from "@/features/explain/quick-win-copy";

/*
 * What the extra call said, checked before anything is stored (docs/quick-wins.md, Tests): unknown ids and ids of another part
 * are dropped; a quote is kept only when it is a verbatim piece of the transcript (so the student only ever sees their own
 * words); at most 120 characters. Anything that is not the shape asked for is no result at all.
 */

export const QUOTE_MAX = 120;

/** The shape the model is asked for, for the part (also sent to Gemini as the response schema). */
export function quickWinOutputSchema(part: ExamPartId) {
  const ids = aiQuickWinsOf(part) as readonly [QuickWinId, ...QuickWinId[]];
  return z.object({
    quickWins: z
      .array(z.object({ id: z.enum(ids), quote: z.string().describe("Copied exactly from the transcript, at most 120 characters."), question: z.number().int().nullable().optional() }))
      .max(6),
    weaknesses: z.array(z.enum(WEAKNESSES)).max(4),
    better: z.string().nullable().optional().describe("English. The student's own words one score step higher, changes in **bold**, at most 600 characters."),
    advice: z
      .object({ blocker: z.string().describe("Uzbek, one line."), action: z.string().describe("Uzbek, one line.") })
      .nullable()
      .optional(),
  });
}

/** Limits of the teacher report's own text (21 Dec); longer is not stored. */
export const BETTER_MAX = 650;
export const ADVICE_MAX = 220;

/** Whitespace, case and the curly/straight quote difference do not matter for "verbatim". */
const normal = (text: string): string =>
  text
    .replace(/[‘’‛`´]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** True when `quote` is a piece of `transcript` (and not empty). */
export function isVerbatim(quote: string, transcript: string): boolean {
  const q = normal(quote);
  return q.length > 0 && normal(transcript).includes(q);
}

function jsonOf(raw: string): unknown {
  const text = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * The model's raw text -> what is stored. Null when it is not the asked-for shape. Lenient about the items (a bad one is
 * dropped) and strict about the envelope.
 */
export function parseQuickWinOutput(raw: string, ctx: { part: ExamPartId; transcript: string; questionCount: number }): StoredQuickWins | null {
  const data = jsonOf(raw);
  if (!data || typeof data !== "object") return null;
  const { quickWins, weaknesses } = data as { quickWins?: unknown; weaknesses?: unknown };
  if (!Array.isArray(quickWins) || !Array.isArray(weaknesses)) return null;
  const allowed = new Set<string>(aiQuickWinsOf(ctx.part));
  const kept: StoredQuickWins["quickWins"] = [];
  for (const item of quickWins) {
    if (!item || typeof item !== "object") continue;
    const { id, quote, question } = item as { id?: unknown; quote?: unknown; question?: unknown };
    if (typeof id !== "string" || !allowed.has(id) || typeof quote !== "string") continue;
    const text = quote.trim();
    if (text.length > QUOTE_MAX || !isVerbatim(text, ctx.transcript)) continue;
    const n = typeof question === "number" && Number.isInteger(question) && question >= 1 && question <= ctx.questionCount ? question : undefined;
    if (QUICK_WIN_TEXT[id as QuickWinId].includes("{n}") && n === undefined) continue; // its sentence names a question
    if (kept.some((k) => k.id === id && k.question === n)) continue;
    kept.push({ id: id as QuickWinId, quote: text, ...(n !== undefined ? { question: n } : {}) });
  }
  const weak: Weakness[] = [...new Set(weaknesses.filter(isWeakness))];
  const out: StoredQuickWins = { quickWins: kept, weaknesses: weak };
  const { better, advice } = data as { better?: unknown; advice?: unknown };
  // The bold marks must pair up; an odd count is dropped rather than shown broken.
  if (typeof better === "string" && better.trim() && better.trim().length <= BETTER_MAX && (better.match(/\*\*/g)?.length ?? 0) % 2 === 0) out.better = better.trim();
  if (advice && typeof advice === "object") {
    const { blocker, action } = advice as { blocker?: unknown; action?: unknown };
    const ok = (t: unknown): t is string => typeof t === "string" && t.trim().length > 0 && t.trim().length <= ADVICE_MAX;
    // Uzbek for students: the apostrophe of o‘/g‘ is always the typographic one, never a plain ' (Umid's rule).
    if (ok(blocker) && ok(action)) out.advice = { blocker: blocker.trim(), action: action.trim() };
  }
  return out;
}
