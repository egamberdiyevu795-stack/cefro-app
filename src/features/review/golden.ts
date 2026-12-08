import type { ExamPartId } from "@/domain/speaking/exam-part";

/**
 * An approved case (evals/golden/*.json, written by `npm run golden:import`, see scripts/lib/golden-import.mjs). The repo is
 * public: a fixture holds no student text, only what the lesson choice needs.
 */
export interface GoldenFixture {
  format: string;
  id: string;
  part: ExamPartId;
  facts: GoldenFacts;
  /** The approved shortcuts that fired (the detectors read the transcript, which a fixture does not keep). */
  shortcuts: string[];
  approved: { lesson: string; bandOk: boolean; wrongCap: string | null };
  appAtImport: { lesson: string; binding: string[] };
  /** The owner picked a lesson the app did not recommend at import time: the case is expected to fail until a rule is fixed. */
  knownDisagreement: boolean;
}

export interface GoldenFacts {
  kind: "multilevel" | "q8";
  /** The quick-win ids and language weaknesses the extra call stored (closed lists, no text); absent in older fixtures. */
  quickWins?: string[];
  weaknesses?: string[];
  /** The stored `scoring`: caps, band, target, statuses of the rules, the biggest fix (all short enums and numbers). */
  scoring: Record<string, unknown>;
  questions?: { id: number; status: string }[];
  points?: { id: string; status: string; rebutted: boolean }[];
  dependence?: string | null;
  /** Repeated error patterns only: names and types, with how often. */
  errorPatterns: { name: string; type: string; count: number }[];
}
