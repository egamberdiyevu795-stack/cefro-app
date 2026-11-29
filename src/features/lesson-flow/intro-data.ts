import { LEVEL_LABELS, type FeatureLevel } from "@/domain/evaluation/multilevel/levels";
import { EXAM_PART_IDS, type ExamPartId } from "@/domain/speaking/exam-part";
import type { HistoryAttempt, HistoryMock } from "@/domain/speaking/history";
import { scoredAttempts, type ScoredAttempt } from "@/features/dashboard/progress";
import type { IntroTest, PartResult } from "@/content/lesson-flow";

/** The level the result shows for a part ("B1"), from its own computed language level. */
function levelOf(attempt: ScoredAttempt): string {
  const scoring = attempt.result.scoring as { language_level?: FeatureLevel; label: string };
  return scoring.language_level ? LEVEL_LABELS[scoring.language_level] : scoring.label;
}

/**
 * What the student has done, from their own attempts only (intro screen 1 never says anything untrue):
 * - the full test: a finished full mock whose four parts are all scored (its newest one) → every part's level and the
 *   real weakest part (the biggest gap to that part's target band; a tie goes to the lower band, then exam order);
 * - otherwise any scored Part 2 answer → "only the Part 2 entry test": its level and the target;
 * - otherwise nothing.
 */
export function introTest(attempts: readonly HistoryAttempt[], mocks: readonly HistoryMock[], part2Target: string): IntroTest {
  const scored = scoredAttempts(attempts).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const mock of [...mocks].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    if (mock.status !== "finished") continue;
    const parts = new Map<ExamPartId, ScoredAttempt>();
    for (const a of scored) if (a.sessionId === mock.id && a.part && !parts.has(a.part)) parts.set(a.part, a);
    if (!EXAM_PART_IDS.every((p) => parts.has(p))) continue;
    const results: PartResult[] = EXAM_PART_IDS.map((part) => ({ part, level: levelOf(parts.get(part)!) }));
    const weakest = EXAM_PART_IDS.map((part) => ({ part, s: parts.get(part)!.result.scoring }))
      .sort((x, y) => y.s.target_band - y.s.band - (x.s.target_band - x.s.band) || x.s.band - y.s.band)[0].part;
    return { kind: "full", weakest, results };
  }
  const part2 = scored.find((a) => a.part === "2");
  if (part2) return { kind: "part2", level: levelOf(part2), target: part2Target };
  return { kind: "none" };
}
