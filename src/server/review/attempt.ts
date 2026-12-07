import "server-only";
import { eq } from "drizzle-orm";
import { getAnySpeakingTask } from "@/content/speaking";
import { examPartOf, type ExamPartId } from "@/domain/speaking/exam-part";
import { getDb } from "@/server/db/client";
import { practiceSessions, speakingAttempts } from "@/server/db/schema";

/** An attempt of a full mock (the only kind the Tekshiruv page reviews), with its exam part; undefined for anything else. */
export async function findReviewAttempt(attemptId: string): Promise<{ attemptId: string; taskId: string; part: ExamPartId } | undefined> {
  const db = await getDb();
  const row = await db
    .select({ id: speakingAttempts.id, taskId: speakingAttempts.taskId, kind: practiceSessions.kind })
    .from(speakingAttempts)
    .innerJoin(practiceSessions, eq(practiceSessions.id, speakingAttempts.sessionId))
    .where(eq(speakingAttempts.id, attemptId))
    .get();
  if (!row || row.kind !== "full_mock") return undefined;
  const task = getAnySpeakingTask(row.taskId);
  const part = task ? examPartOf(task) : null;
  return part ? { attemptId: row.id, taskId: row.taskId, part } : undefined;
}
