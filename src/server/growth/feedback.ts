import "server-only";
import { and, desc, eq } from "drizzle-orm";
import type { FeedbackKind } from "@/domain/growth/feedback";
import { getDb } from "@/server/db/client";
import { feedback, users } from "@/server/db/schema";
import { newId } from "@/server/ids";

/** Saves one answer; the first one per account and kind is kept (a second send changes nothing). Returns whether it was saved now. */
export async function saveFeedback(userId: string, input: { kind: FeedbackKind; rating: number; comment: string | null }, now = new Date()): Promise<boolean> {
  const done = await (await getDb())
    .insert(feedback)
    .values({ id: newId(), userId, kind: input.kind, rating: input.rating, comment: input.comment, createdAt: now.toISOString() })
    .onConflictDoNothing()
    .run();
  return done.rowsAffected === 1;
}

export async function hasGivenFeedback(userId: string, kind: FeedbackKind): Promise<boolean> {
  return Boolean(await (await getDb()).select({ id: feedback.id }).from(feedback).where(and(eq(feedback.userId, userId), eq(feedback.kind, kind))).get());
}

export interface FeedbackLine {
  id: string;
  kind: FeedbackKind;
  rating: number;
  comment: string | null;
  createdAt: string;
  email: string | null;
}

/** The latest feedback with who sent it (for the owner's "Feedback" page). */
export async function listFeedback(limit = 200): Promise<FeedbackLine[]> {
  const rows = await (await getDb())
    .select({ id: feedback.id, kind: feedback.kind, rating: feedback.rating, comment: feedback.comment, createdAt: feedback.createdAt, email: users.email })
    .from(feedback)
    .leftJoin(users, eq(users.id, feedback.userId))
    .orderBy(desc(feedback.createdAt))
    .limit(limit)
    .all();
  return rows;
}
