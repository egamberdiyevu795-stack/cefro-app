import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { getAnySpeakingTask } from "@/content/speaking";
import { isMultilevel, isMultilevelQ8 } from "@/domain/evaluation/stored";
import { examPartOf, type ExamPartId } from "@/domain/speaking/exam-part";
import { MOCK_PARTS } from "@/domain/speaking/full-mock";
import { analyseMultilevel, analyseQ8 } from "@/features/explain/analysis";
import { latestLabels, type ReviewFlag } from "@/features/review/model";
import type { ReviewRecord } from "@/features/review/types";
import { getDb } from "@/server/db/client";
import { analyticsEvents, practiceSessions, speakingAttempts, users } from "@/server/db/schema";
import * as repo from "@/server/attempts/attempt-repository";
import { toAttemptView } from "@/server/attempts/attempt-views";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";
import { partSourceOfAttempt } from "@/server/sessions/mock-result";
import { anonStudentId } from "./anon";

/*
 * Every stored full mock, part by part, for the owner's Tekshiruv page and its export (admin only: the callers check
 * `requireAdmin("owner")`). Each part goes through `partSourceOfAttempt`, the code the student's own mock result uses, so
 * the explanation and the lesson shown here are the ones the student gets. No AI call; nothing is written.
 * A student who withdrew their pilot consent is left out.
 */
export async function loadReviewRecords(): Promise<ReviewRecord[]> {
  const db = await getDb();
  const sessions = await db
    .select({ id: practiceSessions.id, userId: practiceSessions.userId, createdAt: practiceSessions.createdAt, studentSince: users.createdAt, consent: users.consentStatus })
    .from(practiceSessions)
    .innerJoin(users, eq(users.id, practiceSessions.userId))
    .where(eq(practiceSessions.kind, "full_mock"))
    .orderBy(asc(users.createdAt), asc(practiceSessions.createdAt))
    .all();
  const kept = sessions.filter((s) => s.consent !== "withdrawn");
  if (kept.length === 0) return [];

  const attempts = await db.select().from(speakingAttempts).where(inArray(speakingAttempts.sessionId, kept.map((s) => s.id))).orderBy(asc(speakingAttempts.createdAt)).all();
  const eventRows = await db.select().from(analyticsEvents).where(inArray(analyticsEvents.name, ["review_label", "explanation_flagged"])).all();
  const labels = latestLabels(eventRows.filter((e) => e.name === "review_label").map((e) => ({ attemptId: e.attemptId, properties: e.properties, occurredAt: e.occurredAt })));
  const flagRows = eventRows.filter((e) => e.name === "explanation_flagged");

  const mockNoOf = new Map<string, number>();
  const perUser = new Map<string, number>();
  for (const s of kept) {
    const n = (perUser.get(s.userId) ?? 0) + 1;
    perUser.set(s.userId, n);
    mockNoOf.set(s.id, n);
  }

  const quickWinRows = await repo.findQuickWinsFor(attempts.map((a) => a.id));
  // The lesson rule reads the student's own progress, so the owner sees the lesson that student would get.
  const doneOf = new Map<string, Record<string, number>>();
  for (const userId of new Set(kept.map((s) => s.userId))) doneOf.set(userId, (await readLessonProgress(userId)).done);

  const out: ReviewRecord[] = [];
  for (const session of kept) {
    for (const part of MOCK_PARTS) {
      const row = attempts.find((a) => a.sessionId === session.id && examPartOfTask(a.taskId) === part);
      if (!row) continue;
      const [recording, transcript, evaluation] = await Promise.all([repo.findRecording(row.id), repo.findLatestTranscript(row.id), repo.findLatestEvaluation(row.id)]);
      const view = toAttemptView(row, { recording, transcript, evaluation, quickWins: quickWinRows.get(row.id), keepAdvice: true });
      const source = partSourceOfAttempt(part, view, null, { done: doneOf.get(session.userId) });
      const result = view.evaluation?.result ?? null;
      const analysis = result && isMultilevelQ8(result) ? analyseQ8(result) : result && isMultilevel(result) ? analyseMultilevel(result, part) : null;
      const explanation = source.explanation ?? null;
      const flags: ReviewFlag[] = flagRows
        .filter((f) => f.userId === session.userId && propertyOf(f.properties, "part") === part && (f.attemptId === null || f.attemptId === row.id || f.attemptId === session.id))
        .map((f) => ({ part, kind: String(propertyOf(f.properties, "kind") ?? ""), band: typeof propertyOf(f.properties, "band") === "number" ? (propertyOf(f.properties, "band") as number) : null, at: f.occurredAt }));
      out.push({
        attemptId: row.id,
        student: anonStudentId(session.userId),
        mockNo: mockNoOf.get(session.id) ?? 1,
        part,
        attemptNo: row.attemptNumber,
        taskTitle: source.taskTitle,
        state: source.state,
        transcript: view.transcript?.text ?? "",
        durationMs: view.recordingDurationMs,
        band: source.band,
        analysis,
        explanation,
        shortcuts: source.fix?.shortcuts.map((s) => s.id) ?? [],
        lesson: explanation?.lessons[0] ? { step: explanation.lessons[0].step, title: explanation.lessons[0].title } : null,
        reviewable: source.state === "scored" && explanation !== null && explanation.reasons.length > 0,
        label: labels.get(row.id) ?? null,
        flags,
        stored: { result, prompts: promptsOf(row.taskId) },
      });
    }
  }
  return out;
}

function promptsOf(taskId: string): string[] {
  const task = getAnySpeakingTask(taskId);
  return task && "prompts" in task ? [...task.prompts] : [];
}

function examPartOfTask(taskId: string): ExamPartId | null {
  const task = getAnySpeakingTask(taskId);
  return task ? examPartOf(task) : null;
}

function propertyOf(properties: unknown, key: string): unknown {
  return properties && typeof properties === "object" ? (properties as Record<string, unknown>)[key] : undefined;
}

