import "server-only";
import { eq } from "drizzle-orm";
import {
  REVIEW_CHUNKS,
  parseExtraDetails,
  parseStartDetails,
  type ExtraDetails,
  type ReviewChunk,
  type ReviewMarks,
  type StartDetailKey,
} from "@/domain/part2/start-details";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { HttpError } from "@/server/errors";

/** What lessons 2–4 keep for the student: the five START details, the grade, hours and university, and the extra-review marks. */
export interface Part2Start {
  details: Record<StartDetailKey, string> | null;
  /** Many peeks in rounds 2–3: the START is warmed up at the start of the next lesson and in the Telegram review. */
  review: boolean;
  /** Lessons 3 and 4: grade, hours a day and the university (any may still be missing). */
  extras: ExtraDetails;
  /** The same extra-review mark for the MIDDLE and the END (the START's is `review`). */
  reviewMore: Pick<ReviewMarks, "middle" | "end">;
}

const EMPTY: Part2Start = { details: null, review: false, extras: {}, reviewMore: {} };

function parse(raw: string | null | undefined): Part2Start {
  if (!raw) return EMPTY;
  try {
    const value = JSON.parse(raw) as { details?: unknown; review?: unknown; extras?: unknown; reviewMore?: { middle?: unknown; end?: unknown } };
    const details = parseStartDetails(value.details);
    const extras = parseExtraDetails(value.extras);
    return {
      details: details.ok ? details.details : null,
      review: value.review === true,
      extras: extras.ok ? extras.extras : {},
      reviewMore: { ...(value.reviewMore?.middle === true && { middle: true }), ...(value.reviewMore?.end === true && { end: true }) },
    };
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

/** Save the grade, hours and/or university (lessons 3 and 4): what is sent replaces those fields, the rest is kept. */
export async function savePart2Extras(userId: string, input: unknown): Promise<void> {
  const parsed = parseExtraDetails(input);
  if (!parsed.ok) throw new HttpError(400, "invalid_details", parsed.problem);
  const current = await readPart2Start(userId);
  await write(userId, { ...current, extras: { ...current.extras, ...parsed.extras } });
}

/** Mark (or clear) a chunk for extra review (the START unless `chunk` says otherwise). Needs saved details: there is nothing to review before them. */
export async function savePart2Review(userId: string, review: boolean, chunk: ReviewChunk = "start"): Promise<void> {
  if (!(REVIEW_CHUNKS as readonly string[]).includes(chunk)) throw new HttpError(400, "invalid_body", "Noma’lum qism.");
  const current = await readPart2Start(userId);
  if (!current.details) throw new HttpError(400, "no_details", "Avval ma’lumotlaringizni kiriting.");
  if (chunk === "start") await write(userId, { ...current, review });
  else await write(userId, { ...current, reviewMore: { ...current.reviewMore, [chunk]: review } });
}
