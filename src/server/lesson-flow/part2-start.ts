import "server-only";
import { eq } from "drizzle-orm";
import { parseStartDetails, type StartDetailKey } from "@/domain/part2/start-details";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { HttpError } from "@/server/errors";

/** What lesson 2 keeps for the student: the five details and whether the START is marked for extra review. */
export interface Part2Start {
  details: Record<StartDetailKey, string> | null;
  /** Many peeks in rounds 2–3: the START is warmed up at the start of the next lesson and in the Telegram review. */
  review: boolean;
}

const EMPTY: Part2Start = { details: null, review: false };

function parse(raw: string | null | undefined): Part2Start {
  if (!raw) return EMPTY;
  try {
    const value = JSON.parse(raw) as { details?: unknown; review?: unknown };
    const details = parseStartDetails(value.details);
    return { details: details.ok ? details.details : null, review: value.review === true };
  } catch {
    return EMPTY;
  }
}

/** The student's saved START details (and review mark), or nothing saved (also for an unknown user). */
export async function readPart2Start(userId: string): Promise<Part2Start> {
  const row = await (await getDb()).select({ raw: users.part2Start }).from(users).where(eq(users.id, userId)).get();
  return parse(row?.raw);
}

async function write(userId: string, value: Part2Start): Promise<void> {
  await (await getDb()).update(users).set({ part2Start: JSON.stringify(value) }).where(eq(users.id, userId)).run();
}

/** Save the student's five details (checked: all five, short, in English). The review mark is kept. */
export async function savePart2Details(userId: string, input: unknown): Promise<void> {
  const parsed = parseStartDetails(input);
  if (!parsed.ok) throw new HttpError(400, "invalid_details", parsed.problem);
  await write(userId, { ...(await readPart2Start(userId)), details: parsed.details });
}

/** Mark (or clear) the START for extra review. Needs saved details: there is nothing to review before them. */
export async function savePart2Review(userId: string, review: boolean): Promise<void> {
  const current = await readPart2Start(userId);
  if (!current.details) throw new HttpError(400, "no_details", "Enter your details first.");
  await write(userId, { ...current, review });
}
