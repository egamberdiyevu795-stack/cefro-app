import { levelOfSpeaking75, rawToSpeaking75, type ScoreLevel } from "./speaking-score";
import { SPEAKING_SCORE_TABLE } from "./speaking-score-table";

/*
 * The student's score plan (owner, 27 Dec): how many points they aim for in each part, and the 0-75 speaking score those
 * points add up to on the official table. Pure: no clock, no database.
 */

export const PLAN_PARTS = [
  { part: "1.1", max: 5 },
  { part: "1.2", max: 5 },
  { part: "2", max: 5 },
  { part: "3", max: 6 },
] as const;

/** Points aimed for, in the order of `PLAN_PARTS`. */
export type PlanPoints = readonly [number, number, number, number];

/** The plan every student starts from: easy parts high, one point more than B2 needs. */
export const DEFAULT_PLAN: PlanPoints = [5, 4, 3, 3];
export const PLAN_MAX = PLAN_PARTS.reduce((sum, p) => sum + p.max, 0);

/** The fewest raw points that give B2 on the official table (14). */
export const B2_POINTS = SPEAKING_SCORE_TABLE.find(([, score]) => levelOfSpeaking75(score) === "B2")![0];

/** "5-4-3-3": how a plan is kept (a lesson answer and the student's progress). */
export const planText = (plan: PlanPoints): string => plan.join("-");

/** A kept plan, checked against each part's maximum; null when it is not one. */
export function parsePlan(v: unknown): PlanPoints | null {
  if (typeof v !== "string" || !/^\d-\d-\d-\d$/.test(v)) return null;
  const points = v.split("-").map(Number);
  return points.every((p, i) => p <= PLAN_PARTS[i].max) ? (points as unknown as PlanPoints) : null;
}

/** One part a point up or down, never past 0 or the part's maximum. */
export function stepPlan(plan: PlanPoints, index: number, by: 1 | -1): PlanPoints {
  return plan.map((p, i) => (i === index ? Math.max(0, Math.min(PLAN_PARTS[i].max, p + by)) : p)) as unknown as PlanPoints;
}

export interface PlanScore {
  raw: number;
  score: number;
  level: ScoreLevel;
  /** Points above (or, below zero, short of) what B2 needs. */
  spare: number;
}

export function scoreOfPlan(plan: PlanPoints): PlanScore {
  const raw = plan.reduce((sum, p) => sum + p, 0);
  // Whole points from 0 to 21 are always on the table.
  const score = rawToSpeaking75(raw)!;
  return { raw, score, level: levelOfSpeaking75(score), spare: raw - B2_POINTS };
}
