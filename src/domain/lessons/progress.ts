/**
 * A student's lesson progress (the "Darslar" map and "continue where you left off"), as stored for them on the server
 * (users.lesson_progress, JSON) and cached in their browser. Pure: parsing, checking and merging, no storage.
 */

import { PART11_STEPS } from "@/content/lesson-flow/part1-1-pieces";
import { PART12_STEPS } from "@/content/lesson-flow/part1-2-pieces";
import { LESSON_4, splitLesson4 } from "./lesson-4-halves";
import { mergeOwn, parseOwn, type OwnWords } from "./own-words";
import { parsePlan } from "@/domain/speaking/score-plan";
import { isExamWhen, isStartPart, type ExamWhen, type StartPart } from "@/content/lesson-flow/speaking-intro";

/** Where an unfinished lesson was left: the screen and everything the student did on the way to it. */
export interface Resume {
  /** The screen index (in the lesson's own screen list) to reopen at. */
  index: number;
  /** Screens the student has already moved on from (going back to them never asks to redo anything). */
  completed: string[];
  answers: Record<string, string>;
  mistakes: Record<string, number>;
  roundPeeks: Partial<Record<1 | 2 | 3 | 4 | 5, number>>;
  practice: Record<string, number>;
  role?: string;
  /** When this was saved (ms since 1970): the newer of two copies wins. */
  at: number;
}

/** The part picked on the last screen of "Speakingga tanishtiruv": where Home starts. The newer pick wins. */
export interface StartChoice {
  part: StartPart;
  at: number;
  /** How long until the exam, picked on the same screen (13 Dec; absent on older picks). */
  exam?: ExamWhen;
}

/** The points aimed for in each part ("5-4-3-3", score-plan.ts), picked in "Speakingga tanishtiruv". The newer plan wins. */
export interface PlanChoice {
  points: string;
  at: number;
}

export interface LessonProgress {
  /** Finished lesson steps, with when they were first finished (ms). */
  done: Record<string, number>;
  /** Unfinished lessons: where each was left. */
  resume: Record<string, Resume>;
  /** Speakingga tanishtiruv: the part the student chose to start with (absent until they choose). */
  start?: StartChoice;
  /** The student's score plan (absent until they set one). */
  plan?: PlanChoice;
  /** Part 1.1: what the student typed into their own answers. */
  own?: OwnWords;
}

export const EMPTY_PROGRESS: LessonProgress = { done: {}, resume: {} };

/** A bridge retry clears only its last spoken attempt and preparation timer. */
export function clearBridgeRetryResults(answers: Record<string, string>): Record<string, string> {
  const next = { ...answers };
  delete next["bridge-forgive-prep"];
  delete next["bridge-forgive-attempt"];
  return next;
}

/** Part 1.2: a retry from a lesson's last screen clears only the spoken results its milestone is checking. */
export function clearPart12RetryResults(screenId: string, answers: Record<string, string>): Record<string, string> {
  const next = { ...answers };
  if (screenId === "p12-2-6") delete next["p12-2-say"];
  // 2.6 failed → back to 2.4c (level 3) once: that level and the 2.6 result are cleared and the loop is remembered, so a
  // second failure goes on to 2.7 instead of sending the student round again.
  if (screenId === "p12-2-4-r3") {
    delete next["p12-2-r3"];
    delete next["p12-2-say"];
    next["p12-2-loop"] = "1";
  }
  if (screenId === "p12-3-5-1") for (const id of ["p12-3-say-1", "p12-3-say-2", "p12-3-say-3"]) delete next[id];
  if (screenId === "p12-6-yakuniy") delete next["p12-6-final"];
  return next;
}

export interface RetryResults {
  answers: Record<string, string>;
  roundPeeks: Partial<Record<1 | 2 | 3 | 4 | 5, number>>;
  practice: Record<string, number>;
}

/** Clear only the result used by the milestone a retry is checking. */
export function clearLessonRetryResults(step: string, screenId: string, results: RetryResults): RetryResults {
  if (step === "part-2-lesson-bridge") return { ...results, answers: clearBridgeRetryResults(results.answers) };
  if (step.startsWith("part-1-1-")) {
    // Part 1.1: a retry from a lesson's last screen clears only the result its milestone is checking.
    const answers = { ...results.answers };
    if (screenId === "p11-2-4b") delete answers["p11-2-say"];
    if (screenId === "p11-3-r3") delete answers["p11-3-r3"];
    // Lesson 4: a hidden round again clears that part's result; lesson 6: the final test again clears its answer.
    if (screenId === "p11-4-h1") delete answers["p11-4-h1"];
    if (screenId === "p11-4-h2") delete answers["p11-4-h2"];
    if (screenId === "p11-6-final") delete answers["p11-6-final"];
    return { ...results, answers };
  }
  if (step.startsWith("part-1-2-")) return { ...results, answers: clearPart12RetryResults(screenId, results.answers) };

  const answers = { ...results.answers };
  const roundPeeks = { ...results.roundPeeks };
  const practice = { ...results.practice };

  if (step === "part-2-lesson-2" || step === "part-2-lesson-3b") delete roundPeeks[3];
  else if (step === "part-2-lesson-4") delete roundPeeks[screenId === "l4-6" ? 5 : 3];
  else if (step === "part-3-lesson-2b") delete answers["p3-2b-r3"];
  else if (step === "part-3-lesson-3") delete answers["p3-3-say"];
  else if (step === "part-3-lesson-4") for (const id of ["p3-4-prep", "p3-4-answer", "p3-4-result", "p3-4-flip"]) delete answers[id];
  else if (step === "part-3-lesson-6") {
    // A retry (from a card's result or from the end screen back to the final test) clears that card's take only.
    const n = /^p3-6-(\d)-/.exec(screenId)?.[1];
    if (n) for (const part of ["prep", "answer", "result"]) delete answers[`p3-6-${n}-${part}`];
  }
  else if (step === "part-2-lesson-5") delete answers["q3-speak"];
  else if (step === "part-2-lesson-6") {
    const card = /^l6-(.+)-speak$/.exec(screenId)?.[1];
    if (card) {
      delete practice[card];
      delete answers[`${card}-speak`];
    }
  }

  return { answers, roundPeeks, practice };
}

/** The lesson steps progress is kept for (the intro, Part 2 lessons 0–8 and Part 3 lessons 0–6). Anything else is refused. */
export const PROGRESS_STEPS = [
  "intro",
  "speaking-intro",
  "part-2-lesson-0",
  "part-2-lesson-1",
  "part-2-lesson-2",
  "part-2-lesson-3a",
  "part-2-lesson-3b",
  "part-2-lesson-4",
  "part-2-lesson-5",
  "part-2-lesson-bridge",
  "part-2-lesson-6",
  "part-2-lesson-7",
  "part-2-lesson-8",
  "part-3-lesson-0",
  "part-3-lesson-1",
  "part-3-lesson-2a",
  "part-3-lesson-2b",
  "part-3-lesson-3",
  "part-3-lesson-4",
  "part-3-lesson-5",
  "part-3-lesson-6",
] as const;
export const isProgressStep = (step: unknown): step is string =>
  typeof step === "string" && ((PROGRESS_STEPS as readonly string[]).includes(step) || PART12_STEPS.includes(step) || PART11_STEPS.includes(step) ||
    // Saved before lesson 4 became two (or by a page still open from then): read as its halves.
    step === LESSON_4);

const ID = /^[A-Za-z0-9_-]{1,60}$/;
const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0 && v < 1e14;
const count = (v: unknown, max: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : null);

function record<T>(v: unknown, keep: (x: unknown) => T | null, max = 120): Record<string, T> {
  const out: Record<string, T> = {};
  if (typeof v !== "object" || v === null || Array.isArray(v)) return out;
  for (const [k, x] of Object.entries(v).slice(0, max)) {
    if (!ID.test(k)) continue;
    const kept = keep(x);
    if (kept !== null) out[k] = kept;
  }
  return out;
}

/** A resume point, checked and trimmed (ids short, counts sane); null when it is not one. */
export function parseResume(v: unknown): Resume | null {
  if (typeof v !== "object" || v === null) return null;
  const r = v as Record<string, unknown>;
  const index = count(r.index, 500);
  if (index === null || !Number.isInteger(index) || !isTime(r.at)) return null;
  const completed = Array.isArray(r.completed) ? r.completed.filter((x): x is string => typeof x === "string" && ID.test(x)).slice(0, 200) : [];
  const peeks = record(r.roundPeeks, (x) => count(x, 1000), 5);
  return {
    index,
    completed,
    answers: record(r.answers, (x) => (typeof x === "string" && ID.test(x) ? x : null)),
    mistakes: record(r.mistakes, (x) => count(x, 1000)),
    roundPeeks: Object.fromEntries(Object.entries(peeks).filter(([k]) => /^[1-5]$/.test(k))) as Resume["roundPeeks"],
    practice: record(r.practice, (x) => count(x, 3600)),
    ...(typeof r.role === "string" && r.role.length <= 100 && { role: r.role }),
    at: r.at,
  };
}

/** A start choice, checked; null when it is not one. */
export function parseStart(v: unknown): StartChoice | null {
  if (typeof v !== "object" || v === null) return null;
  const r = v as Record<string, unknown>;
  if (!isStartPart(r.part) || !isTime(r.at)) return null;
  return isExamWhen(r.exam) ? { part: r.part, at: r.at, exam: r.exam } : { part: r.part, at: r.at };
}

/** A score plan, checked; null when it is not one. */
export function parsePlanChoice(v: unknown): PlanChoice | null {
  if (typeof v !== "object" || v === null) return null;
  const r = v as Record<string, unknown>;
  return typeof r.points === "string" && parsePlan(r.points) && isTime(r.at) ? { points: r.points, at: r.at } : null;
}

/** Stored progress, read leniently: anything unknown or damaged is dropped, never an error. */
export function parseProgress(raw: unknown): LessonProgress {
  let v: unknown = raw;
  if (typeof raw === "string") {
    try {
      v = JSON.parse(raw);
    } catch {
      return { done: {}, resume: {} };
    }
  }
  if (typeof v !== "object" || v === null) return { done: {}, resume: {} };
  const p = v as { done?: unknown; resume?: unknown; start?: unknown; plan?: unknown; own?: unknown };
  const done = Object.fromEntries(Object.entries(record(p.done, (x) => (isTime(x) ? x : null))).filter(([k]) => isProgressStep(k)));
  const resume = Object.fromEntries(Object.entries(record(p.resume, parseResume)).filter(([k]) => isProgressStep(k)));
  const start = parseStart(p.start);
  const plan = parsePlanChoice(p.plan);
  const own = parseOwn(p.own);
  return splitLesson4({ done, resume, ...(start && { start }), ...(plan && { plan }), ...(own && { own }) });
}

/**
 * Two copies of the same student's progress (server and browser) as one: a lesson is done if either says so (first
 * finish time kept); for a resume point the newer copy wins, and a resume point older than the lesson's finish is dropped.
 */
export function mergeProgress(a: LessonProgress, b: LessonProgress): LessonProgress {
  const done: Record<string, number> = { ...a.done };
  for (const [step, at] of Object.entries(b.done)) done[step] = done[step] ? Math.min(done[step], at) : at;
  const resume: Record<string, Resume> = {};
  for (const step of new Set([...Object.keys(a.resume), ...Object.keys(b.resume)])) {
    const x = a.resume[step];
    const y = b.resume[step];
    const newer = !x ? y : !y ? x : y.at > x.at ? y : x;
    // Finished after this place was saved: the lesson opens from the beginning next time.
    const finishedAt = Math.max(a.done[step] ?? 0, b.done[step] ?? 0);
    if (newer && newer.at > finishedAt) resume[step] = newer;
  }
  const start = !a.start ? b.start : !b.start ? a.start : b.start.at > a.start.at ? b.start : a.start;
  const plan = !a.plan ? b.plan : !b.plan ? a.plan : b.plan.at > a.plan.at ? b.plan : a.plan;
  const own = mergeOwn(a.own, b.own);
  return { done, resume, ...(start && { start }), ...(plan && { plan }), ...(own && { own }) };
}
