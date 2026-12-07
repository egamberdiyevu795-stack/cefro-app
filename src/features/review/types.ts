import type { ExamPartId } from "@/domain/speaking/exam-part";
import type { Explanation, PartAnalysis } from "@/features/explain/types";
import type { MockPartBand, MockPartState } from "@/features/mock-result/part-source";
import type { ReviewFlag, ReviewLabel } from "./model";

/** One scored (or not scored) part of a stored full mock as the Tekshiruv page shows it. JSON-safe; no names, no ids of the student. */
export interface ReviewPart {
  attemptId: string;
  /** "S-a1b2c3": anonymous, stable. */
  student: string;
  /** 1-based, per student, oldest mock first. */
  mockNo: number;
  part: ExamPartId;
  attemptNo: number;
  taskTitle: string | null;
  state: MockPartState;
  transcript: string;
  durationMs: number;
  band: MockPartBand | null;
  /** All the caps of the part (what the band is the minimum of) and which ones bind, from the stored result. */
  analysis: PartAnalysis | null;
  /** What the student would see: the reasons, the ladder, the lesson. The same code path as the student's page. */
  explanation: Explanation | null;
  /** Every approved shortcut the detectors found for this part (ids), what the golden fixture keeps instead of the transcript. */
  shortcuts: string[];
  /** The lesson the app recommends (the first reason's); null for a part without an explanation. */
  lesson: { step: string; title: string } | null;
  /** Only a scored part with an explanation is reviewed. */
  reviewable: boolean;
  label: ReviewLabel | null;
  flags: ReviewFlag[];
}

/** What the export adds per part: the stored result and the inputs the golden test needs to run the app's code again. */
export interface ReviewRecord extends ReviewPart {
  stored: { result: unknown; prompts: string[] };
}
