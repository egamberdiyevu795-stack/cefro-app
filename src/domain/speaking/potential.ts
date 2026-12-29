import type { ExamPartId } from "./exam-part";

/*
 * What a student can reach in each part WITHOUT raising their English: the score their level allows once the task is done as
 * the exam asks (the rubrics' language_cap, server/evaluation/rubrics; potential.test.ts keeps the two equal). Umid, 29 Dec:
 * the easy parts are filled first, by the student's potential, not by the plan's number.
 */
const RANK: Record<string, number> = { below_A1: 0, A1: 1, below_A2: 1, A2: 2, below_B1: 2, above_A2: 3, B1: 3, above_B1: 4, B2: 4, above_B2: 5, C1: 5, above_C1: 5 };
//                                          -  A1 A2 B1 B2 C1
const REACH: Record<ExamPartId, readonly number[]> = { "1.1": [0, 2, 4, 5, 5, 5], "1.2": [0, 0, 2, 4, 5, 5], "2": [0, 0, 0, 2, 4, 5], "3": [0, 0, 0, 2, 4, 5] };

/** The student's level: shown in at least two parts (one lucky or misjudged part proves nothing); null with fewer than two. */
export function studentRank(levels: readonly (string | undefined)[]): number | null {
  const ranks = levels.flatMap((l) => (l !== undefined && l in RANK ? [RANK[l]] : [])).sort((a, b) => b - a);
  return ranks.length < 2 ? null : ranks[1];
}

export const reachOf = (part: ExamPartId, rank: number): number => REACH[part][rank];
