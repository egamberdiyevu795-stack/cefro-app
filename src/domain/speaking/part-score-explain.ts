import type { ExamPartId } from "./exam-part";
import { levelOfSpeaking75, rawToSpeaking75, type ScoreLevel } from "./speaking-score";

/*
 * What one part's band means on the 0-75 speaking scale (Umid, 29 Dec): many students know only the 75 scale and not how
 * much each part gives. UZBMB's table (speaking-score-table.ts) converts only the SUM of the four marks, so a single part has
 * no official "/75" of its own and none is ever made up here. Two honest facts instead:
 *   - perPoint: how much +1 mark in this part adds to the 0-75 score, from the table around the student's level;
 *   - projected: the 0-75 score IF every part went like this one (a stated assumption, shown folded, "taxminan").
 * Pure: no clock, no database.
 */

/** Each part's highest mark (Q1-3, Q4-6, Q7: 0-5; Q8: 0-6); 21 in all. */
export const PART_MAX: Readonly<Record<ExamPartId, number>> = { "1.1": 5, "1.2": 5, "2": 5, "3": 6 };
export const RAW_MAX = 21;

export type PartScoreExplain = {
  part: ExamPartId;
  band: number;
  max: number;
  /** 0-75 points one more mark in this part adds (rounded), or null at the top. */
  perPoint: number | null;
  /** The official score and level if every part had this part's share of its maximum. */
  projected: { score: number; level: ScoreLevel };
};

const half = (x: number) => Math.round(x * 2) / 2;

/** Null for a band that is not a whole mark from 0 to the part's maximum. */
export function explainPartScore(part: ExamPartId, band: number): PartScoreExplain | null {
  const max = PART_MAX[part];
  if (!Number.isInteger(band) || band < 0 || band > max) return null;
  const raw = half((band / max) * RAW_MAX);
  const score = rawToSpeaking75(raw);
  if (score === null) return null;
  // One more mark in this part, the others as projected: the step on the table from `raw`.
  const up = band < max ? rawToSpeaking75(Math.min(RAW_MAX, raw + 1)) : null;
  return { part, band, max, perPoint: up === null ? null : up - score, projected: { score, level: levelOfSpeaking75(score) } };
}
