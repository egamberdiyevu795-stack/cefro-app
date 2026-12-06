import type { StoredEvaluation } from "@/domain/evaluation/stored";
import { examPartOf, examPartOfResult, type ExamPartId } from "@/domain/speaking/exam-part";
import { q3KindOfPrompt } from "@/content/speaking/part2-q3-kind";
import { firings } from "./index";
import { isApproved } from "./approval";
import { SHORTCUTS } from "./registry";
import type { ShortcutId } from "./types";

/*
 * The review sheet for Umid (decided 6 Dec): every detector is run on stored attempts, each firing becomes one row
 * (attempt, detector, evidence, what the student said), and he marks it right or wrong. A detector ships at 9 right out of
 * 10 or better. `npm run shortcuts:review` writes it (test/review/shortcut-review.review.ts); this file is the pure part.
 * Approval is ignored here on purpose: the sheet is how a detector earns its approval.
 */
export interface StoredAttempt {
  id: string;
  /** The task snapshot's part number and target level (examPartOf). */
  task: { part: number; level: string; prompts: string[] };
  evaluation: StoredEvaluation | null;
  transcript: string;
  /** The recording's length. */
  durationMs: number;
}

export interface ReviewRow {
  attempt: string;
  part: ExamPartId;
  detector: ShortcutId;
  /** Whether students already see it (approval.ts). */
  approved: boolean;
  evidence: string;
  /** What the student said (the quote the result would show). */
  quote: string;
}

export function reviewRows(attempts: readonly StoredAttempt[]): ReviewRow[] {
  const rows: ReviewRow[] = [];
  for (const a of attempts) {
    const ev = a.evaluation;
    if (!ev || (ev.kind !== "multilevel" && ev.kind !== "multilevel_q8")) continue;
    const part = ev.kind === "multilevel_q8" ? ("3" as const) : examPartOfResult(ev) ?? examPartOf(a.task);
    if (!part) continue;
    const input = {
      part,
      ml: ev.kind === "multilevel" ? ev : null,
      q8: ev.kind === "multilevel_q8" ? ev : null,
      transcript: a.transcript,
      durationMs: a.durationMs,
      prompts: a.task.prompts,
      q3Kind: part === "2" ? q3KindOfPrompt(a.task.prompts[2]) : null,
    };
    for (const f of firings(input)) rows.push({ attempt: a.id, part, detector: f.spec.id, approved: isApproved(f.spec.id), evidence: f.detection.evidence, quote: f.detection.quote });
  }
  return rows;
}

const HEADER = ["attempt", "part", "detector", "approved", "evidence", "what_the_student_said", "right_or_wrong", "note"] as const;
const cell = (value: string): string => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/** The CSV Umid opens: one row per firing, the last two columns empty for him to fill. */
export function toCsv(rows: readonly ReviewRow[]): string {
  const lines = rows.map((r) => [r.attempt, r.part, r.detector, r.approved ? "yes" : "no", r.evidence, r.quote, "", ""].map((v) => cell(String(v))).join(","));
  return [HEADER.join(","), ...lines].join("\n") + "\n";
}

/** How many firings each detector has on this set, and how many more it needs for a ten-row review. */
export function summary(rows: readonly ReviewRow[]): string[] {
  return SHORTCUTS.map((s) => {
    const n = rows.filter((r) => r.detector === s.id).length;
    return `${s.id.padEnd(24)} Part ${s.part.padEnd(4)} ${String(n).padStart(3)} firing(s)${n >= 10 ? "" : `, ${10 - n} more needed for a 10-row review`}${isApproved(s.id) ? "  [approved]" : ""}`;
  });
}
