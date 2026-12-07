/**
 * The retry goal for a grammar or vocabulary fix, and the repeated error patterns it (and the "why not higher" reasons)
 * may come from.
 *
 * A language fix or reason comes from a REPEATED error pattern only: a pattern the model named that at least two of the
 * student's errors of that skill belong to. A single one-off mistake is never the basis of a goal or a reason (decided
 * 6 Dec): fixing one slip does not move the language level. One-off errors stay in the collapsed error list. Without a
 * repeated pattern the goal is null and the model's own advice for the skill stays. Pure, so Part 1/2 and Part 3 share it.
 */
export interface GoalError {
  quote: string;
  correction: string;
  type: string;
  pattern?: string;
}
export interface GoalPattern {
  name: string;
  rule: string;
  how_to_fix?: string;
}
type Assessment = { errors?: readonly GoalError[]; error_patterns?: readonly GoalPattern[] };

/** A named pattern with the errors that belong to it. */
export interface RepeatedPattern<P extends GoalPattern = GoalPattern, E extends GoalError = GoalError> {
  pattern: P;
  errors: E[];
}

/** The patterns of one skill (or any, without `feature`) that at least two errors belong to, in the model's order. */
export function repeatedPatterns<P extends GoalPattern, E extends GoalError>(
  assessment: { errors?: readonly E[]; error_patterns?: readonly P[] },
  feature?: string,
): RepeatedPattern<P, E>[] {
  const errors = assessment.errors ?? [];
  const found: RepeatedPattern<P, E>[] = [];
  for (const pattern of assessment.error_patterns ?? []) {
    const own = errors.filter((e) => e.pattern === pattern.name && (feature === undefined || e.type === feature));
    if (own.length >= 2) found.push({ pattern, errors: own });
  }
  return found;
}

export function errorExampleGoal(assessment: Assessment, feature: string): { objective: string; success_check: string } | null {
  if (feature !== "grammar" && feature !== "vocabulary") return null;
  const repeated = repeatedPatterns(assessment, feature)[0];
  if (!repeated) return null;
  const { pattern } = repeated;
  return {
    objective: `Shu turdagi xatoni takrorlamang: ${pattern.name}. ${pattern.rule}`.trim(),
    success_check: `Javobingizda bu turdagi xato boshqa yo’q: ${pattern.name}.`,
  };
}
