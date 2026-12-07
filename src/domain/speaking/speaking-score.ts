import { SPEAKING_SCORE_TABLE } from "./speaking-score-table";

/*
 * Raw multilevel speaking total (0-21, half-point steps) -> official UZBMB 0-75 speaking score, and the official level bands
 * on that score. The values live only in `speaking-score-table.ts` (with their source). Pure: no clock, no database.
 */

const SCORE_BY_RAW: ReadonlyMap<number, number> = new Map(SPEAKING_SCORE_TABLE);

/**
 * The official 0-75 score for a raw total. Accepts 0 to 21 in 0.5 steps and nothing else: a value off the grid, out of range,
 * or not a finite number returns null. Never rounds and never interpolates.
 */
export function rawToSpeaking75(raw: number): number | null {
  if (typeof raw !== "number") return null;
  return SCORE_BY_RAW.get(raw) ?? null;
}

/** The levels the official bands on the 0-75 score give. "Below B1" is a real result. */
export type ScoreLevel = "Below B1" | "B1" | "B2" | "C1";

/** UZBMB's bands (docs/official-scale.md, section 1.4): C1 65-75, B2 51-64, B1 38-50, below B1 0-37. */
export function levelOfSpeaking75(score: number): ScoreLevel {
  if (score >= 65) return "C1";
  if (score >= 51) return "B2";
  if (score >= 38) return "B1";
  return "Below B1";
}

/** The score a level starts at on UZBMB's bands, for the levels that have a level above. */
const NEXT_LEVEL: Record<Exclude<ScoreLevel, "C1">, { level: Exclude<ScoreLevel, "Below B1">; from: number }> = {
  "Below B1": { level: "B1", from: 38 },
  B1: { level: "B2", from: 51 },
  B2: { level: "C1", from: 65 },
};

/**
 * How many raw points (sum of the four part bands) the next level needs, by the official table: the smallest raw total
 * whose score reaches the next level's first score, minus the raw total now. Whole points (our bands are whole numbers).
 * Null at C1 (no level above) or when the raw total is not on the table.
 */
export function pointsToNextLevel(raw: number): { level: ScoreLevel; points: number } | null {
  const score = rawToSpeaking75(raw);
  if (score === null) return null;
  const current = levelOfSpeaking75(score);
  if (current === "C1") return null;
  const next = NEXT_LEVEL[current];
  const row = SPEAKING_SCORE_TABLE.find(([, s]) => s >= next.from);
  return row ? { level: next.level, points: Math.max(1, Math.ceil(row[0] - raw)) } : null;
}
