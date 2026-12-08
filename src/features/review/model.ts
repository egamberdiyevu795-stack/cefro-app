import { isQuickWinId } from "@/features/explain/quick-wins";
import type { QuickWinId } from "@/features/explain/quick-win-copy";
import type { CapKind } from "@/features/explain/types";
import type { EventProperties } from "@/domain/analytics/events";
import type { ExamPartId } from "@/domain/speaking/exam-part";

/*
 * The Tekshiruv page's labels (Umid, 6 Dec, "Real-data check"): per scored part of a stored full mock two questions,
 * "Baho to’g’rimi?" (ha / yo’q + which cap is wrong + an optional note) and "Dars to’g’rimi?" (ha / another lesson).
 * A label is saved as a `review_label` analytics event (no migration); the latest event of an attempt wins. Pure and
 * browser-safe.
 */

export const CAP_KINDS: readonly CapKind[] = ["questions", "coverage", "prompt_reading", "language"];
export const NOTE_MAX = 400;

/** One saved verdict. `null` = that question is not answered yet. */
export interface ReviewLabel {
  bandOk: boolean | null;
  /** Set when `bandOk` is false: the cap that is wrong. */
  wrongCap: CapKind | null;
  note: string | null;
  lessonOk: boolean | null;
  /** Set when `lessonOk` is false: the lesson step that should be recommended instead. */
  lessonStep: string | null;
  /** "Tezkor yutuq to’g’rimi?" (docs/quick-wins.md): asked only for a part that shows quick wins; null = not answered (or none shown). */
  quickWinOk: boolean | null;
  /** Set when `quickWinOk` is false: which of the shown quick wins are wrong. */
  wrongQuickWins: QuickWinId[];
  /** ISO time the label was saved. */
  at: string;
}

export type ReviewLabelInput = Omit<ReviewLabel, "at">;

/**
 * Both questions answered (and the third when the part shows quick wins), and the "no" answers say what is wrong: the case
 * counts as "tasdiqlandi".
 */
export function isConfirmed(label: ReviewLabelInput | null | undefined, hasQuickWins = false): boolean {
  if (!label) return false;
  if (hasQuickWins && (label.quickWinOk === null || (label.quickWinOk === false && label.wrongQuickWins.length === 0))) return false;
  if (label.bandOk === null || label.lessonOk === null) return false;
  if (label.bandOk === false && !label.wrongCap) return false;
  if (label.lessonOk === false && !label.lessonStep) return false;
  return true;
}

/** Validate what the browser sent; null when it is not a label. `knownSteps` are the lesson steps of the list. */
export function parseLabelInput(value: unknown, knownSteps: ReadonlySet<string>): ReviewLabelInput | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const tri = (x: unknown): boolean | null | undefined => (x === true || x === false ? x : x === null || x === undefined ? null : undefined);
  const bandOk = tri(v.bandOk);
  const lessonOk = tri(v.lessonOk);
  if (bandOk === undefined || lessonOk === undefined) return null;
  const wrongCap = v.wrongCap === null || v.wrongCap === undefined ? null : CAP_KINDS.includes(v.wrongCap as CapKind) ? (v.wrongCap as CapKind) : undefined;
  if (wrongCap === undefined) return null;
  const lessonStep = v.lessonStep === null || v.lessonStep === undefined ? null : typeof v.lessonStep === "string" && knownSteps.has(v.lessonStep) ? v.lessonStep : undefined;
  if (lessonStep === undefined) return null;
  const note = typeof v.note === "string" && v.note.trim() ? v.note.trim().slice(0, NOTE_MAX) : null;
  const quickWinOk = tri(v.quickWinOk);
  if (quickWinOk === undefined) return null;
  const wrong = Array.isArray(v.wrongQuickWins) ? v.wrongQuickWins.filter(isQuickWinId) : [];
  return { bandOk, wrongCap: bandOk === false ? wrongCap : null, note, lessonOk, lessonStep: lessonOk === false ? lessonStep : null, quickWinOk, wrongQuickWins: quickWinOk === false ? [...new Set(wrong)] : [] };
}

/** The label as the analytics event's flat properties. */
export function labelProperties(part: ExamPartId, label: ReviewLabelInput): EventProperties {
  return { part, band_ok: label.bandOk, wrong_cap: label.wrongCap, note: label.note, lesson_ok: label.lessonOk, lesson_step: label.lessonStep, quick_win_ok: label.quickWinOk, wrong_quick_wins: label.wrongQuickWins.join(",") };
}

/** The label from a stored event's properties; null when they are not a label (never throws on odd stored data). */
export function labelFromProperties(properties: unknown, at: string): ReviewLabel | null {
  if (!properties || typeof properties !== "object") return null;
  const p = properties as Record<string, unknown>;
  const tri = (x: unknown) => (x === true || x === false ? x : null);
  const cap = CAP_KINDS.includes(p.wrong_cap as CapKind) ? (p.wrong_cap as CapKind) : null;
  return { bandOk: tri(p.band_ok), wrongCap: cap, note: typeof p.note === "string" && p.note ? p.note : null, lessonOk: tri(p.lesson_ok), lessonStep: typeof p.lesson_step === "string" && p.lesson_step ? p.lesson_step : null, quickWinOk: tri(p.quick_win_ok), wrongQuickWins: typeof p.wrong_quick_wins === "string" ? p.wrong_quick_wins.split(",").filter(isQuickWinId) : [], at };
}

/** Latest label per attempt from stored events (any order). */
export function latestLabels(events: readonly { attemptId: string | null; properties: unknown; occurredAt: string }[]): Map<string, ReviewLabel> {
  const out = new Map<string, ReviewLabel>();
  for (const e of [...events].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))) {
    if (!e.attemptId) continue;
    const label = labelFromProperties(e.properties, e.occurredAt);
    if (label) out.set(e.attemptId, label);
  }
  return out;
}

/** "n/28 tasdiqlandi": confirmed parts of the scored ones. */
export function progressOf(parts: readonly { reviewable: boolean; label: ReviewLabelInput | null; hasQuickWins?: boolean }[]): { done: number; total: number } {
  const reviewable = parts.filter((p) => p.reviewable);
  return { done: reviewable.filter((p) => isConfirmed(p.label, p.hasQuickWins ?? false)).length, total: reviewable.length };
}

/** A student's "Bu noto’g’ri" flag, shown next to the part it flags. */
export interface ReviewFlag {
  part: string;
  kind: string;
  band: number | null;
  at: string;
}
