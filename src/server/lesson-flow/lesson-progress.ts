import "server-only";
import { eq } from "drizzle-orm";
import { isProgressStep, mergeProgress, parseProgress, parseResume, type LessonProgress } from "@/domain/lessons/progress";
import { isExamWhen, isStartPart } from "@/content/lesson-flow/speaking-intro";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { HttpError } from "@/server/errors";

/** The student's lesson progress (nothing yet, also for an unknown user). */
export async function readLessonProgress(userId: string): Promise<LessonProgress> {
  const row = await (await getDb()).select({ raw: users.lessonProgress }).from(users).where(eq(users.id, userId)).get();
  return parseProgress(row?.raw ?? null);
}

async function write(userId: string, value: LessonProgress): Promise<void> {
  await (await getDb()).update(users).set({ lessonProgress: JSON.stringify(value) }).where(eq(users.id, userId)).run();
}

/**
 * One change from the lesson player: `{ step, resume }` (where an unfinished lesson was left) or `{ step, done: true }`
 * (the lesson's last screen was reached), or `{ start }` (the part chosen to start with). Merged with what is stored, so an older save arriving late (slow network)
 * never undoes a newer one, and a finished lesson stays finished.
 */
export async function saveLessonProgress(userId: string, input: unknown): Promise<LessonProgress> {
  if (typeof input !== "object" || input === null) throw new HttpError(400, "invalid_body", "Saqlanadigan narsa yo’q.");
  const body = input as { step?: unknown; resume?: unknown; done?: unknown; start?: unknown; exam?: unknown };
  // `{ start: part }`: the part picked at the end of "Speakingga tanishtiruv" (where Home starts). The latest pick wins.
  if (body.start !== undefined) {
    if (!isStartPart(body.start)) throw new HttpError(400, "invalid_body", "Noma’lum qism.");
    // `exam`: how long until the exam, picked on the same screen (optional; anything unknown is ignored).
    const start = isExamWhen(body.exam) ? { part: body.start, at: Date.now(), exam: body.exam } : { part: body.start, at: Date.now() };
    const next = mergeProgress(await readLessonProgress(userId), { done: {}, resume: {}, start });
    await write(userId, next);
    return next;
  }
  if (!isProgressStep(body.step)) throw new HttpError(400, "invalid_step", "Noma’lum dars.");
  const step = body.step;
  let change: LessonProgress;
  if (body.done === true) change = { done: { [step]: Date.now() }, resume: {} };
  else {
    const resume = parseResume(body.resume);
    if (!resume) throw new HttpError(400, "invalid_body", "Saqlanadigan narsa yo’q.");
    // The browser's clock may be off: never in the future, so a later save can still win.
    change = { done: {}, resume: { [step]: { ...resume, at: Math.min(resume.at, Date.now()) } } };
  }
  const next = mergeProgress(await readLessonProgress(userId), change);
  await write(userId, next);
  return next;
}
