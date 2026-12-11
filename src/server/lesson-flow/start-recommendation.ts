import "server-only";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { buildMockResultView } from "@/features/mock-result/view-model";
import { listMockHistory } from "@/server/sessions/mock-history";
import { getMockResult } from "@/server/sessions/mock-result";

/**
 * "Speakingga tanishtiruv", last screen: the part the existing lesson rule recommends from the student's latest finished
 * mock (the mock result's "lesson" pick: the part furthest below its target). Null with no mock or nothing to recommend.
 * Never throws: a tag is not worth a broken lesson.
 */
export async function startRecommendationFor(userId: string): Promise<ExamPartId | null> {
  try {
    const mocks = await listMockHistory(userId);
    const latest = mocks.find((m) => m.status === "finished");
    if (!latest) return null;
    const view = buildMockResultView(await getMockResult(userId, latest.id));
    return view.quickWins?.lesson?.part ?? null;
  } catch {
    return null;
  }
}
