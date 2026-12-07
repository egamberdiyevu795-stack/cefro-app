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
    reasons: { kind: string; rule: string; quote: string | null; fix: string; shortcut: string | null; lessonStep: string; lessonTitle: string }[];
    ladder: string | null;
    /** Every approved shortcut that fired for this part. */
    shortcuts: string[];
    lesson: string | null;
  } | null;
  label: { bandOk: boolean | null; wrongCap: string | null; note: string | null; lessonOk: boolean | null; lessonStep: string | null; savedAt: string } | null;
  studentFlags: { kind: string; band: number | null }[];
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
        }
      : null,
    label: r.label ? { bandOk: r.label.bandOk, wrongCap: r.label.wrongCap, note: r.label.note ? scrubText(r.label.note) : null, lessonOk: r.label.lessonOk, lessonStep: r.label.lessonStep, savedAt: r.label.at } : null,
    studentFlags: r.flags.map((f) => ({ kind: f.kind, band: f.band })),
  }));
  return { format: EXPORT_FORMAT, exportedAt: now.toISOString(), parts };
}
