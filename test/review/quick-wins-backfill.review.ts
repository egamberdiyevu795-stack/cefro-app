import fs from "node:fs";
import { describe, it } from "vitest";
import { getAnySpeakingTask } from "@/content/speaking";
import { isMultilevel, isMultilevelQ8 } from "@/domain/evaluation/stored";
import { MOCK_PARTS } from "@/domain/speaking/full-mock";
import { getDb } from "@/server/db/client";
import { practiceSessions, speakingAttempts } from "@/server/db/schema";
import * as repo from "@/server/attempts/attempt-repository";
import { toAttemptView } from "@/server/attempts/attempt-views";
import { detectQuickWins, partOfTask } from "@/server/quick-wins/detect";
import { eq, inArray } from "drizzle-orm";

/**
 * `npm run quick-wins:backfill`: runs the quick-wins detector on the stored FULL-MOCK part attempts that have no quick_wins row,
 * so the owner can check them in Tekshiruv. Default is a DRY RUN (counts only, no AI call, nothing written). Set
 * QUICK_WINS_BACKFILL=apply to run the calls: each one is a real, budgeted AI call (ai_calls kind "quick_wins": refused while
 * AI is paused or over the daily budget). QUICK_WINS_BACKFILL_LIMIT caps how many attempts one run handles (default 20).
 * Only attempts with a completed evaluation and a transcript are touched; nothing else is written. The hosted database when
 * TURSO_DATABASE_URL is set, else the local file (DATABASE_PATH).
 */
describe("quick wins backfill", () => {
  it("fills quick wins for stored full-mock parts that have none", { timeout: 3_600_000 }, async () => {
    for (const file of [".env.local", ".env"]) if (fs.existsSync(file)) process.loadEnvFile(file);
    const apply = process.env.QUICK_WINS_BACKFILL === "apply";
    const limit = Number(process.env.QUICK_WINS_BACKFILL_LIMIT ?? 20);
    const db = await getDb();
    const sessions = await db.select({ id: practiceSessions.id }).from(practiceSessions).where(eq(practiceSessions.kind, "full_mock")).all();
    if (sessions.length === 0) return void console.log("No full mocks stored: nothing to backfill.");
    const attempts = await db.select().from(speakingAttempts).where(inArray(speakingAttempts.sessionId, sessions.map((s) => s.id))).all();
    const have = await repo.findQuickWinsFor(attempts.map((a) => a.id));
    const todo = attempts.filter((a) => a.status === "completed" && !have.has(a.id));
    let done = 0, skipped = 0, found = 0;
    for (const row of todo) {
      const task = getAnySpeakingTask(row.taskId);
      const part = task ? partOfTask(task) : null;
      if (!task || !part || !MOCK_PARTS.includes(part)) { skipped++; continue; }
      if (done >= limit) break;
      if (!apply) { done++; continue; }
      const [recording, transcript, evaluation] = await Promise.all([repo.findRecording(row.id), repo.findLatestTranscript(row.id), repo.findLatestEvaluation(row.id)]);
      const view = toAttemptView(row, { recording, transcript, evaluation });
      const result = view.evaluation?.result;
      if (!result || !(isMultilevel(result) || isMultilevelQ8(result)) || !view.transcript?.text) { skipped++; continue; }
      const stored = await detectQuickWins({
        userId: row.userId, attemptId: row.id, task, result, transcript: view.transcript.text,
        durationMs: view.recordingDurationMs ?? 0, questionSeconds: view.metrics?.questionSeconds ?? null,
      });
      done++;
      if (stored) found += stored.quickWins.length;
    }
    console.log(`\nQuick wins backfill (${apply ? "APPLY" : "dry run"}): ${attempts.length} full-mock attempts, ${todo.length} completed without quick wins, ${done} ${apply ? "processed" : "would be processed (limit " + limit + ")"}, ${skipped} skipped${apply ? `, ${found} quick wins stored` : ""}.\n`);
  });
});
