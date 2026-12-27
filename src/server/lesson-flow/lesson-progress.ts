import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { parsePlan, planText } from "@/domain/speaking/score-plan";
import { isProgressStep, mergeProgress, parseProgress, parseResume, type LessonProgress } from "@/domain/lessons/progress";
import { isExamWhen, isStartPart } from "@/content/lesson-flow/speaking-intro";
import { capOwn, parseOwn } from "@/domain/lessons/own-words";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { HttpError } from "@/server/errors";

/** The student's lesson progress (nothing yet, also for an unknown user). */
export async function readLessonProgress(userId: string): Promise<LessonProgress> {
  const row = await (await getDb()).select({ raw: users.lessonProgress }).from(users).where(eq(users.id, userId)).get();
  return parseProgress(row?.raw ?? null);
}

/**
 * Merges one change into what is stored. Two saves can arrive together (the typed words and the place in the lesson), so a
 * row that changed since it was read is read and merged again: neither save is lost.
 */
async function change(userId: string, patch: LessonProgress): Promise<LessonProgress> {
  const db = await getDb();
  for (let tries = 0; ; tries++) {
    const row = await db.select({ raw: users.lessonProgress }).from(users).where(eq(users.id, userId)).get();
    const raw = row?.raw ?? null;
    const next = mergeProgress(parseProgress(raw), patch);
    const same = raw === null ? isNull(users.lessonProgress) : eq(users.lessonProgress, raw);
    const written = await db
      .update(users)
      .set({ lessonProgress: JSON.stringify(next) })
      .where(tries < 5 ? and(eq(users.id, userId), same) : eq(users.id, userId))
      .returning({ id: users.id });
    if (written.length > 0 || !row || tries >= 5) return next;
  }
}

/**
 * One change from the lesson player: `{ step, resume }` (where an unfinished lesson was left) or `{ step, done: true }`
 * (the lesson's last screen was reached), `{ start }` (the part chosen to start with), `{ plan }` (the points aimed for in each part), or `{ own }` (Part 1.1: the words typed into the student's own answers). Merged with what is stored, so an older save arriving late (slow network)
 * never undoes a newer one, and a finished lesson stays finished.
 */
export async function saveLessonProgress(userId: string, input: unknown): Promise<LessonProgress> {
  if (typeof input !== "object" || input === null) throw new HttpError(400, "invalid_body", "Saqlanadigan narsa yo’q.");
  const body = input as { step?: unknown; resume?: unknown; done?: unknown; start?: unknown; exam?: unknown; plan?: unknown; own?: unknown };
  // `{ start: part }`: the part picked at the end of "Speakingga tanishtiruv" (where Home starts). The latest pick wins.
  if (body.start !== undefined) {
    if (!isStartPart(body.start)) throw new HttpError(400, "invalid_body", "Noma’lum qism.");
    // `exam`: how long until the exam, picked on the same screen (optional; anything unknown is ignored).
    const start = isExamWhen(body.exam) ? { part: body.start, at: Date.now(), exam: body.exam } : { part: body.start, at: Date.now() };
    return change(userId, { done: {}, resume: {}, start });
  }
  if (body.plan !== undefined) {
    const points = parsePlan(body.plan);
    if (!points) throw new HttpError(400, "invalid_body", "Noma’lum reja.");
    return change(userId, { done: {}, resume: {}, plan: { points: planText(points), at: Date.now() } });
  }
  if (body.own !== undefined) {
    const own = parseOwn(body.own);
    if (!own) throw new HttpError(400, "invalid_body", "Saqlanadigan narsa yo’q.");
    return change(userId, { done: {}, resume: {}, own: capOwn(own, Date.now()) });
  }
  if (!isProgressStep(body.step)) throw new HttpError(400, "invalid_step", "Noma’lum dars.");
  const step = body.step;
  let patch: LessonProgress;
  if (body.done === true) patch = { done: { [step]: Date.now() }, resume: {} };
  else {
    const resume = parseResume(body.resume);
    if (!resume) throw new HttpError(400, "invalid_body", "Saqlanadigan narsa yo’q.");
    // The browser's clock may be off: never in the future, so a later save can still win.
    patch = { done: {}, resume: { [step]: { ...resume, at: Math.min(resume.at, Date.now()) } } };
  }
  // Through the reader: a save from a page opened before lesson 4 became two is kept as its halves.
  return change(userId, parseProgress(patch));
}
