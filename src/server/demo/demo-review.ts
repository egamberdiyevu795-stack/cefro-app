import "server-only";
import { analyseMultilevel, analyseQ8 } from "@/features/explain/analysis";
import { isMultilevel, isMultilevelQ8 } from "@/domain/evaluation/stored";
import type { ReviewRecord } from "@/features/review/types";
import { anonStudentId } from "@/server/review/anon";
import { demoMockResult, demoPartView } from "./demo-mock";

/**
 * Mock mode (`?mock=1`) of the Tekshiruv page: the four parts of the demo mock as review records, so the page can be
 * looked at (on a phone, in a preview) with no database and no admin account. Demo data only; nothing is stored.
 */
export async function demoReviewRecords(): Promise<ReviewRecord[]> {
  const mock = await demoMockResult();
  const records: ReviewRecord[] = [];
  for (const source of mock.parts) {
    const view = await demoPartView(source.part);
    if (!view || !source.attemptId) continue;
    const result = view.evaluation?.result ?? null;
    const explanation = source.explanation ?? null;
    records.push({
      attemptId: source.attemptId,
      student: anonStudentId("demo-student"),
      mockNo: 1,
      part: source.part,
      attemptNo: view.attemptNumber,
      taskTitle: source.taskTitle,
      state: source.state,
      transcript: view.transcript?.text ?? "",
      durationMs: view.recordingDurationMs,
      band: source.band,
      analysis: result && isMultilevelQ8(result) ? analyseQ8(result) : result && isMultilevel(result) ? analyseMultilevel(result, source.part) : null,
      explanation,
      shortcuts: source.fix?.shortcuts.map((s) => s.id) ?? [],
      lesson: explanation?.reasons[0]?.lesson ?? null,
      reviewable: source.state === "scored" && explanation !== null && explanation.reasons.length > 0,
      label: null,
      flags: [],
      stored: { result, prompts: [] },
    });
  }
  return records;
}
