import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { describe, it } from "vitest";
import { parseStoredEvaluation } from "@/domain/evaluation/stored";
import { reviewRows, summary, toCsv, type StoredAttempt } from "@/features/shortcuts/review";

/**
 * `npm run shortcuts:review`: runs every shortcut detector on the stored attempts and writes the sheet Umid marks
 * (attempt, detector, evidence, what the student said, right_or_wrong). Read-only (SELECT only). Writes to
 * SHORTCUT_REVIEW_OUT (default ./data/shortcut-review.csv; data/ is not committed): the sheet holds student words, so it
 * stays on the owner's machine and is never pasted into a PR or a chat.
 *
 * The hosted database when TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are set, else the local file (DATABASE_PATH,
 * default ./data/cefro.db).
 */
describe("shortcut review sheet", () => {
  it("runs every detector on stored attempts and writes the CSV", async () => {
    for (const file of [".env.local", ".env"]) if (fs.existsSync(file)) process.loadEnvFile(file);
    const url = process.env.TURSO_DATABASE_URL;
    const dbPath = process.env.DATABASE_PATH ?? "./data/cefro.db";
    if (!url && !fs.existsSync(dbPath)) {
      console.log(`No database at ${dbPath} yet: nothing to review.`);
      return;
    }
    const client = url ? createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN }) : createClient({ url: `file:${dbPath}` });
    try {
      // The latest evaluation of every completed attempt, with its transcript, recording length and task snapshot.
      const res = await client.execute(`
        SELECT a.id AS id, t.part AS part, t.level AS level, t.content AS content, e.schema_version AS schemaVersion, e.result AS result,
               (SELECT tr.text FROM transcripts tr WHERE tr.attempt_id = a.id ORDER BY tr.created_at DESC LIMIT 1) AS transcript,
               (SELECT rec.duration_ms FROM recordings rec WHERE rec.attempt_id = a.id) AS durationMs
          FROM speaking_attempts a
          JOIN speaking_tasks t ON t.id = a.task_id AND t.version = a.task_version
          JOIN evaluations e ON e.attempt_id = a.id AND e.created_at = (SELECT MAX(e2.created_at) FROM evaluations e2 WHERE e2.attempt_id = a.id)
         WHERE a.status = 'completed'`);
      const attempts: StoredAttempt[] = [];
      for (const r of res.rows) {
        const content = JSON.parse(String(r.content)) as { prompts?: string[] };
        attempts.push({
          id: String(r.id),
          task: { part: Number(r.part), level: String(r.level), prompts: content.prompts ?? [] },
          evaluation: parseStoredEvaluation(Number(r.schemaVersion), JSON.parse(String(r.result))),
          transcript: String(r.transcript ?? ""),
          durationMs: Number(r.durationMs ?? 0),
        });
      }
      const rows = reviewRows(attempts);
      const out = process.env.SHORTCUT_REVIEW_OUT ?? "./data/shortcut-review.csv";
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, toCsv(rows));
      console.log(`\nShortcut review: ${attempts.length} completed attempts, ${rows.length} firings → ${out}\n`);
      for (const line of summary(rows)) console.log(line);
      console.log("");
    } finally {
      client.close();
    }
  });
});
