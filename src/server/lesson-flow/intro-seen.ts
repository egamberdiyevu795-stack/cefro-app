import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { nowIso } from "@/server/ids";

/** Has this student finished the one-time CEFRO intro? False for an unknown user. */
export async function hasSeenIntro(userId: string): Promise<boolean> {
  const row = await (await getDb()).select({ at: users.lessonIntroSeenAt }).from(users).where(eq(users.id, userId)).get();
  return Boolean(row?.at);
}

/** Record that the student finished the intro. The first time stays: a second call changes nothing. */
export async function markIntroSeen(userId: string): Promise<void> {
  const db = await getDb();
  const row = await db.select({ at: users.lessonIntroSeenAt }).from(users).where(eq(users.id, userId)).get();
  if (row?.at) return;
  await db.update(users).set({ lessonIntroSeenAt: nowIso() }).where(eq(users.id, userId)).run();
}
