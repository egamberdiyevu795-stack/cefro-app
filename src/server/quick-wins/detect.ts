import "server-only";
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { Q8Result } from "@/domain/evaluation/q8/result";
import { isArgumentTask, type AnySpeakingTask } from "@/domain/speaking/any-task";
import { examPartOf, type ExamPartId } from "@/domain/speaking/exam-part";
import type { StoredQuickWins } from "@/features/explain/quick-wins";
import * as repo from "@/server/attempts/attempt-repository";
import { getEnv } from "@/server/config/env";
import { assertAiAvailable, recordAiCall } from "@/server/cost/ai-cost";
import { logger } from "@/server/logging/logger";
import { getQuickWinModel, type QuickWinModel } from "./model";
import { parseQuickWinOutput } from "./parse";
import { buildQuickWinPrompt } from "./prompt";
import { withDeadline } from "@/server/attempts/deadline";

/*
 * The one extra AI call per scored part (docs/quick-wins.md, "Detection", step 2): text only, low thinking, closed lists, after
 * the evaluation. Its cost is stored like every AI call (ai_calls, kind "quick_wins": counted by the daily budget, and refused
 * while the kill switch is on or the budget is reached). If anything goes wrong (no key, paused, over budget, timeout, refused,
 * bad output) there are no AI quick wins for the part, an older row is removed, and the result page works as it always did.
 * Never throws.
 */

export interface QuickWinRun {
  userId: string;
  attemptId: string;
  task: AnySpeakingTask;
  result: MultilevelResult | Q8Result;
  transcript: string;
  durationMs: number;
  /** Seconds used per question when stored (Part 1 uploads); null otherwise. */
  questionSeconds: readonly number[] | null;
}

/** The exam part of the task being scored. */
export function partOfTask(task: AnySpeakingTask): ExamPartId | null {
  return isArgumentTask(task) ? "3" : examPartOf(task);
}

/** What the student was asked, as the model needs it. */
function questionsOf(task: AnySpeakingTask): string[] {
  if (isArgumentTask(task)) return [task.statement, ...task.points.map((p) => `${p.id} (${p.side}): ${p.text}`)];
  return "prompts" in task ? [...task.prompts] : [];
}

/** Questions the part's quotes may point at (a Part 2 or Part 1 part has 3; Part 3 has none). */
const questionCountOf = (task: AnySpeakingTask): number => (isArgumentTask(task) ? 0 : "prompts" in task ? task.prompts.length : 0);

/** Run the call, validate, store. Returns what was stored, or null when there are no AI quick wins for the part. */
export async function detectQuickWins(run: QuickWinRun, options: { deadlineAt?: number; model?: QuickWinModel | null } = {}): Promise<StoredQuickWins | null> {
  const context = { attemptId: run.attemptId, userId: run.userId };
  try {
    await repo.deleteQuickWins(run.attemptId); // the stored quick wins must always belong to the stored result
    const part = partOfTask(run.task);
    const model = options.model === undefined ? getQuickWinModel() : options.model;
    if (!part || !model) return null;
    try {
      await assertAiAvailable();
    } catch (error) {
      logger.info("Quick wins skipped: AI paused or over budget", { ...context, error });
      return null;
    }
    const timeoutMs = Math.min(getEnv().QUICK_WINS_TIMEOUT_MS, options.deadlineAt ? options.deadlineAt - Date.now() - 2_000 : Infinity);
    if (timeoutMs < 3_000) {
      logger.info("Quick wins skipped: no time left in the processing budget", context);
      return null;
    }
    const prompt = buildQuickWinPrompt({ part, questions: questionsOf(run.task), transcript: run.transcript, questionSeconds: run.questionSeconds, durationMs: run.durationMs, scoring: run.result.scoring });
    const startedAt = Date.now();
    const out = await withDeadline(model.detect(prompt, part), Date.now() + timeoutMs, "quick wins");
    const latencyMs = Date.now() - startedAt;
    // The call is paid whatever it says: stored before the answer is checked.
    await recordAiCall({ userId: run.userId, attemptId: run.attemptId, kind: "quick_wins", provider: out.provider, model: out.model, inputTokens: out.inputTokens, outputTokens: out.outputTokens });
    const stored = parseQuickWinOutput(out.output, { part, transcript: run.transcript, questionCount: questionCountOf(run.task) });
    if (!stored) {
      logger.warn("Quick wins: the model's answer was not usable", context);
      return null;
    }
    await repo.saveQuickWins({ attemptId: run.attemptId, result: stored, provider: out.provider, model: out.model, inputTokens: out.inputTokens, outputTokens: out.outputTokens, latencyMs });
    return stored;
  } catch (error) {
    logger.warn("Quick wins failed; the part shows none", { ...context, error });
    return null;
  }
}
