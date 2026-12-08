import { courseSteps, lessonsFor, questionsOf } from "@/features/explain/lesson-rule";
import { weaknessesOf } from "@/features/explain/quick-wins";
import type { ReviewRecord } from "./types";

/*
 * "Claude uchun eksport": one JSON document for Claude to read and compare with the owner's labels. Anonymous ids only:
 * no names, emails, phone numbers or user/attempt ids. Per part: the transcript, the stored result, what the app shows
 * (caps, reasons, ladder, lesson) and the owner's label. `scripts/golden-import.mjs` turns the approved cases into fixtures.
 */

export const EXPORT_FORMAT = "cefro-review-export-v1";

/** Emails and long digit runs (phone numbers) are removed from free text; a spoken name cannot be found by a rule, so the page says so. */
export function scrubText(text: string): string {
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, "[raqam]");
}

/** Scrub every string inside a JSON value (keys and numbers stay as they are). */
export function scrubDeep(value: unknown): unknown {
  if (typeof value === "string") return scrubText(value);
  if (Array.isArray(value)) return value.map(scrubDeep);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrubDeep(v)]));
  return value;
}

/** The id of a case in the export and in the golden fixtures: anonymous student, mock number and part. */
export function caseId(r: Pick<ReviewRecord, "student" | "mockNo" | "part">): string {
  return `${r.student}-m${r.mockNo}-p${r.part.replace(".", "")}`;
}

export interface ExportPart {
  id: string;
  student: string;
  mock: number;
  part: string;
  attempt: number;
  band: { band: number; bandMax: number; target: number; label: string } | null;
  transcript: string;
  durationMs: number;
  prompts: string[];
  storedResult: unknown;
  app: {
    caps: { kind: string; cap: number }[];
    binding: { kind: string; cap: number; ifLifted: number | null }[];
    reasons: { kind: string; rule: string | null; quote: string | null; fix: string; shortcut: string | null; lessonStep: string; lessonTitle: string }[];
    ladder: string | null;
    /** Every approved shortcut that fired for this part. */
    shortcuts: string[];
    lesson: string | null;
    /** Quick wins as shown (docs/quick-wins.md): ids, where they came from, the student's own quote, the points the part gains. */
    quickWins: { id: string; source: string; quote: string | null; question: number | null; gain: number }[];
    /** The lesson the rule gives a student who finished the part's course (what a golden case approves: no progress is kept in a fixture). */
    lessonIfFinished: string | null;
    /** The lessons by the lesson rule, with which case picked each. */
    lessons: { step: string; title: string; kind: string }[];
    /** What the extra call stored: ids, quotes and the language weaknesses; null when it did not run. */
    storedQuickWins: { quickWins: { id: string; quote: string; question?: number }[]; weaknesses: string[] } | null;
  } | null;
  label: {
    bandOk: boolean | null;
    wrongCap: string | null;
    note: string | null;
    lessonOk: boolean | null;
    lessonStep: string | null;
    quickWinOk: boolean | null;
    wrongQuickWins: string[];
    savedAt: string;
  } | null;
  studentFlags: { kind: string; band: number | null }[];
}

/** The lesson the rule picks when the student has finished the part's whole course (the same for everyone with the same mistakes). */
function lessonIfFinished(r: ReviewRecord): string | null {
  if (!r.explanation) return null;
  const done = Object.fromEntries(courseSteps(r.part).map((step) => [step, true]));
  const picked = lessonsFor(r.part, done, { quickWins: r.explanation.quickWins.map((q) => q.id), weaknesses: weaknessesOf(r.explanation.storedQuickWins), questions: questionsOf(r.explanation.quickWins) });
  return picked[0]?.step ?? null;
}

export function buildExport(records: readonly ReviewRecord[], now = new Date()): { format: string; exportedAt: string; parts: ExportPart[] } {
  const parts = records.map((r): ExportPart => ({
    id: caseId(r),
    student: r.student,
    mock: r.mockNo,
    part: r.part,
    attempt: r.attemptNo,
    band: r.band ? { band: r.band.band, bandMax: r.band.bandMax, target: r.band.targetBand, label: r.band.label } : null,
    transcript: scrubText(r.transcript),
    durationMs: r.durationMs,
    prompts: r.stored.prompts,
    storedResult: scrubDeep(r.stored.result ?? null),
    app: r.explanation
      ? {
          caps: r.explanation.analysis.caps,
          binding: r.explanation.analysis.binding,
          reasons: r.explanation.reasons.map((x) => ({ kind: x.kind, rule: x.rule, quote: x.quote ? scrubText(x.quote.text) : null, fix: x.fix, shortcut: x.shortcut?.id ?? null, lessonStep: x.lesson.step, lessonTitle: x.lesson.title })),
          ladder: r.explanation.ladder?.text ?? null,
          shortcuts: r.shortcuts,
          lesson: r.lesson?.step ?? null,
          lessonIfFinished: lessonIfFinished(r),
          quickWins: r.explanation.quickWins.map((q) => ({ id: q.id, source: q.source, quote: q.quote ? scrubText(q.quote) : null, question: q.question, gain: q.gain })),
          lessons: r.explanation.lessons.map((l) => ({ step: l.step, title: l.title, kind: l.kind })),
          storedQuickWins: r.explanation.storedQuickWins ? { quickWins: r.explanation.storedQuickWins.quickWins.map((q) => ({ ...q, quote: scrubText(q.quote) })), weaknesses: r.explanation.storedQuickWins.weaknesses } : null,
        }
      : null,
    label: r.label ? { bandOk: r.label.bandOk, wrongCap: r.label.wrongCap, note: r.label.note ? scrubText(r.label.note) : null, lessonOk: r.label.lessonOk, lessonStep: r.label.lessonStep, quickWinOk: r.label.quickWinOk, wrongQuickWins: r.label.wrongQuickWins, savedAt: r.label.at } : null,
    studentFlags: r.flags.map((f) => ({ kind: f.kind, band: f.band })),
  }));
  return { format: EXPORT_FORMAT, exportedAt: now.toISOString(), parts };
}
