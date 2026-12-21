import "server-only";
import { isNotNull } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { getPostHogServer } from "@/server/posthog-server";

/**
 * The student's exam date as PostHog person properties, so retention can be split by how close the exam is
 * (month plan, 20 Dec). `exam_date` is "YYYY-MM-DD" or null (no date, Skip, Remove); `exam_date_skipped` tells Skip apart
 * from never asked. PostHog computes "days to exam" from `exam_date` itself, so nothing here goes stale.
 * Best effort: never throws or stalls the request.
 */
export interface ExamDatePerson {
  examDate: string | null;
  examDateSkippedAt: string | null;
}

export function examDateProperties(p: ExamDatePerson): { exam_date: string | null; exam_date_skipped: boolean } {
  return { exam_date: p.examDate, exam_date_skipped: !p.examDate && Boolean(p.examDateSkippedAt) };
}

export async function setExamDatePerson(userId: string, person: ExamDatePerson): Promise<void> {
  try {
    const posthog = getPostHogServer();
    if (!posthog) return;
    posthog.identify({ distinctId: userId, properties: examDateProperties(person) });
    await Promise.race([posthog.flush().catch(() => {}), new Promise<void>((resolve) => setTimeout(resolve, 300))]);
  } catch {
    // Analytics is best effort.
  }
}

/**
 * Send every stored exam date (the morning cron runs it daily). Students who set a date before this shipped, and dates
 * copied by an account merge, reach PostHog this way. A few hundred identify calls a day; one flush at the end.
 */
export async function syncAllExamDates(): Promise<number> {
  try {
    const posthog = getPostHogServer();
    if (!posthog) return 0;
    const rows = await (await getDb())
      .select({ id: users.id, examDate: users.examDate, examDateSkippedAt: users.examDateSkippedAt })
      .from(users)
      .where(isNotNull(users.examDate))
      .all();
    for (const row of rows) posthog.identify({ distinctId: row.id, properties: examDateProperties(row) });
    await Promise.race([posthog.flush().catch(() => {}), new Promise<void>((resolve) => setTimeout(resolve, 5000))]);
    return rows.length;
  } catch {
    return 0;
  }
}
