import { growthEvent } from "@/features/growth/events";
import { mergeProgress, parseProgress, type LessonProgress, type PlanChoice, type Resume, type StartChoice } from "@/domain/lessons/progress";
import { LESSON_4, LESSON_4A, LESSON_4B, splitLesson4 } from "@/domain/lessons/lesson-4-halves";
import { mergeOwn, type OwnWords } from "@/domain/lessons/own-words";
import type { ExamWhen, StartPart } from "@/content/lesson-flow/speaking-intro";
import type { ExtraDetails, StartDetails } from "@/domain/part2/start-details";
import type { AnswerCheck, Lesson6Record } from "@/content/lesson-flow/types";

export type { Resume } from "@/domain/lessons/progress";

/*
 * Lesson progress, one store per student (`owner`: the account id, or "demo" in mock mode, so two accounts on one phone
 * never mix). Kept on the server for the student (users.lesson_progress: it follows them to any device) and cached in
 * this browser (localStorage), so a lesson opens at once and works on a bad connection; the two are merged on every
 * page that shows progress (`seedFromServer`). Mock mode keeps it in this browser only. What is kept:
 *   - which lessons are finished (the "Darslar" map: done / current / next),
 *   - where an unfinished lesson was left (✕ "Natijangiz saqlanadi": reopening continues from the same screen, with the
 *     answers given so far),
 *   - the newest details and extras the student typed, so the next lesson has them even when the save to the server is
 *     still waiting for the network (slow 3G),
 *   - lesson 6's cards and the free checks of its first whole answer, for lesson 8 (this browser only).
 * Every read and write is wrapped: storage can be full, blocked or missing, and a lesson must never fail because of it.
 */

interface Store {
  /** Finished lesson steps, with when they were finished. */
  done: Record<string, number>;
  resume: Record<string, Resume>;
  /** The part chosen at the end of "Speakingga tanishtiruv" (where Home starts). */
  start?: StartChoice;
  /** The score plan set in "Speakingga tanishtiruv". */
  plan?: PlanChoice;
  /** Part 1.1: what the student typed into their own answers. */
  own?: OwnWords;
  details?: StartDetails;
  extras?: ExtraDetails;
  lesson6?: Lesson6Record;
  /** Completed bridge lessons keep their result so the finish screen stays truthful when reopened. */
  finishedAnswers?: Record<string, Record<string, string>>;
  /** Finished milestone lessons keep the checks that decided the message shown when reopened. */
  finishedResults?: Record<string, FinishedResult>;
}

export interface FinishedResult {
  answers: Record<string, string>;
  /** Wrong picks on retry tasks (Part 3 lesson 1's result line). */
  mistakes?: Record<string, number>;
  roundPeeks: Partial<Record<1 | 2 | 3 | 4 | 5, number>>;
  practice: Record<string, number>;
}

const MILESTONE_STEPS = new Set([
  "part-2-lesson-2",
  "part-2-lesson-3b",
  "part-2-lesson-4",
  "part-2-lesson-5",
  "part-2-lesson-6",
  "part-3-lesson-1",
  "part-3-lesson-2b",
  "part-3-lesson-3",
  "part-3-lesson-4",
  "part-3-lesson-6",
]);

const key = (owner: string) => `cefro-lessons:${owner}`;
const EMPTY: Store = { done: {}, resume: {} };

export function readStore(owner: string): Store {
  try {
    const raw = window.localStorage.getItem(key(owner));
    if (!raw) return { ...EMPTY, done: {}, resume: {} };
    const v = JSON.parse(raw) as Partial<Store>;
    const results = v.finishedResults ?? {};
    const old4 = results[LESSON_4];
    return splitLesson4({ done: v.done ?? {}, resume: v.resume ?? {}, start: v.start, plan: v.plan, own: v.own, details: v.details, extras: v.extras, lesson6: v.lesson6, finishedAnswers: v.finishedAnswers ?? {}, finishedResults: old4 ? { [LESSON_4A]: old4, [LESSON_4B]: old4, ...results } : results });
  } catch {
    return { ...EMPTY, done: {}, resume: {} };
  }
}

function writeStore(owner: string, update: (s: Store) => Store): void {
  try {
    window.localStorage.setItem(key(owner), JSON.stringify(update(readStore(owner))));
    window.dispatchEvent(new Event(PROGRESS_EVENT));
  } catch {
    // Not remembered this time; the lesson goes on.
  }
}

/** Fired (in this tab) after every change, so the map and the dashboard card update. */
export const PROGRESS_EVENT = "cefro-lesson-progress";

/** The server's copy (passed by the page) merged into this browser's: done lessons from both, the newer place wins. */
export function seedFromServer(owner: string, server: LessonProgress | undefined): void {
  if (!server) return;
  writeStore(owner, (s) => ({ ...s, ...mergeProgress(parseProgress({ done: s.done, resume: s.resume, start: s.start, plan: s.plan, own: s.own }), server) }));
}

/** "Speakingga tanishtiruv", last screen: the part the student starts with. Kept in this browser and for the student on the server. */
export function saveStartPart(owner: string, part: StartPart, exam?: ExamWhen): Promise<boolean> {
  writeStore(owner, (s) => ({ ...s, start: exam ? { part, at: Date.now(), exam } : { part, at: Date.now() } }));
  if (!syncs(owner)) return Promise.resolve(true);
  return saveReliably(PROGRESS_URL, exam ? { start: part, exam } : { start: part });
}

/** "Aqlli reja": the points the student aims for in each part. Kept in this browser and for the student on the server. */
export function saveScorePlan(owner: string, points: string): void {
  writeStore(owner, (s) => ({ ...s, plan: { points, at: Date.now() } }));
  if (syncs(owner)) void saveReliably(PROGRESS_URL, { plan: points });
}

const PROGRESS_URL = "/api/account/lesson-progress";
const syncs = (owner: string) => owner !== "demo";
const resumeTimers: Record<string, number> = {};
const resumeLatest: Record<string, Resume> = {};

/** Sends the latest place of every lesson still waiting (a step changed within the last moment). */
function flushResumes(): void {
  for (const step of Object.keys(resumeTimers)) {
    window.clearTimeout(resumeTimers[step]);
    delete resumeTimers[step];
    void saveReliably(PROGRESS_URL, { step, resume: resumeLatest[step] });
  }
}
let flushHooked = false;

export function saveResume(owner: string, step: string, resume: Resume): void {
  writeStore(owner, (s) => ({ ...s, resume: { ...s.resume, [step]: resume } }));
  if (!syncs(owner)) return;
  // To the server too, at most every 1.5 s per lesson (every answer changes it), and at once when the page is left.
  resumeLatest[step] = resume;
  if (resumeTimers[step] !== undefined) window.clearTimeout(resumeTimers[step]);
  resumeTimers[step] = window.setTimeout(() => {
    delete resumeTimers[step];
    void saveReliably(PROGRESS_URL, { step, resume: resumeLatest[step] });
  }, 1500);
  if (!flushHooked) {
    flushHooked = true;
    window.addEventListener("pagehide", flushResumes);
  }
}

/* Part 1.1: the student's own words. The answers are read deep inside the lesson's pieces, so the owner is set once. */

let wordsOwner: string | undefined;
export function setWordsOwner(owner: string): void {
  wordsOwner = owner;
}
export const readOwn = (): OwnWords => (wordsOwner === undefined ? {} : (readStore(wordsOwner).own ?? {}));

let ownWaiting: OwnWords | undefined;
let ownTimer: number | undefined;
let ownHooked = false;
function flushOwn(): void {
  window.clearTimeout(ownTimer);
  const own = ownWaiting;
  ownWaiting = undefined;
  if (own) void saveReliably(PROGRESS_URL, { own });
}

/** Kept in this browser at once, and for the student on the server 1.5 s after the last key (or when the page is left). */
export function saveOwn(change: OwnWords): void {
  const owner = wordsOwner;
  if (owner === undefined) return;
  writeStore(owner, (s) => ({ ...s, own: mergeOwn(s.own, change) }));
  if (!syncs(owner)) return;
  ownWaiting = mergeOwn(ownWaiting, change);
  window.clearTimeout(ownTimer);
  ownTimer = window.setTimeout(flushOwn, 1500);
  if (!ownHooked) {
    ownHooked = true;
    window.addEventListener("pagehide", flushOwn);
  }
}

export function readResume(owner: string, step: string): Resume | undefined {
  return readStore(owner).resume[step];
}

/** The lesson's last screen was reached: it is finished, and its next opening starts from the beginning. */
export function markDone(owner: string, step: string, result?: FinishedResult): void {
  // Growth analytics: reported the first time this lesson is finished on this device (not for the demo).
  if (syncs(owner) && !readStore(owner).done[step]) growthEvent("lesson_finished", { step });
  writeStore(owner, (s) => {
    const resume = { ...s.resume };
    delete resume[step];
    return {
      ...s,
      done: { ...s.done, [step]: s.done[step] ?? Date.now() },
      resume,
      ...(result && step === "part-2-lesson-bridge" && { finishedAnswers: { ...s.finishedAnswers, [step]: result.answers } }),
      ...(result && (MILESTONE_STEPS.has(step) || step.startsWith("part-1-2-") || step.startsWith("part-1-1-")) && { finishedResults: { ...s.finishedResults, [step]: result } }),
    };
  });
  if (!syncs(owner)) return;
  if (resumeTimers[step] !== undefined) {
    window.clearTimeout(resumeTimers[step]);
    delete resumeTimers[step];
  }
  void saveReliably(PROGRESS_URL, { step, done: true });
}

export function saveTyped(owner: string, patch: { details?: StartDetails; extras?: ExtraDetails }): void {
  writeStore(owner, (s) => ({
    ...s,
    ...(patch.details && { details: { ...s.details, ...patch.details } }),
    ...(patch.extras && { extras: { ...s.extras, ...patch.extras } }),
  }));
}

/**
 * Lesson 6: a whole answer's free checks. The card counts as practised; the first answer ever is kept for lesson 8 (and
 * updated while the student ticks its self-check, until another take finishes).
 */
export function saveLesson6Check(owner: string, check: AnswerCheck): void {
  writeStore(owner, (s) => {
    const before = s.lesson6 ?? { practised: [] };
    const practised = before.practised.includes(check.card) ? before.practised : [...before.practised, check.card];
    const first = !before.first || before.first.at === check.at ? check : before.first;
    return { ...s, lesson6: { practised, first } };
  });
}

/* ───────────────────────── saves to the server that wait for the network ───────────────────────── */

type Pending = { url: string; body: string };
const PENDING_KEY = "cefro-lesson-pending";
/** How long one save may take before it is kept for later (3G can stall for a long time). */
const SAVE_TIMEOUT_MS = 8000;

function readPending(): Pending[] {
  try {
    return JSON.parse(window.localStorage.getItem(PENDING_KEY) ?? "[]") as Pending[];
  } catch {
    return [];
  }
}
function writePending(list: Pending[]): void {
  try {
    if (list.length === 0) window.localStorage.removeItem(PENDING_KEY);
    else window.localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-20)));
  } catch {
    // Nothing more can be done; the details are still in the lesson store.
  }
}

async function put(p: Pending): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), SAVE_TIMEOUT_MS);
  try {
    // keepalive: a save started as the page closes still arrives.
    const res = await fetch(p.url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: p.body, signal: ctrl.signal, keepalive: true });
    // A 4xx will not get better by retrying (signed out, bad input): only network failures and 5xx are kept.
    return res.ok || (res.status >= 400 && res.status < 500);
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

let flushing: Promise<void> | null = null;
/** Sends every save that is still waiting, oldest first; stops at the first one that fails (the network is still bad). */
export function flushPending(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    let list = readPending();
    while (list.length > 0) {
      if (!(await put(list[0]))) break;
      list = readPending().slice(1);
      writePending(list);
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/**
 * A save to the server that never stops the student and is never lost: tried now (up to 8 s), and if the network fails
 * it waits in this browser and is sent again on the next save, when the phone is back online, or on the next lesson.
 * Resolves once it was sent or kept (never throws).
 */
export async function saveReliably(url: string, body: unknown): Promise<boolean> {
  const p: Pending = { url, body: JSON.stringify(body) };
  // Older saves go first, so a newer detail is never overwritten by an older one.
  await flushPending();
  if (readPending().length === 0 && (await put(p))) return true;
  writePending([...readPending(), p]);
  return false;
}

/** Keeps waiting saves moving: on mount and whenever the phone comes back online. */
export function watchPending(): () => void {
  void flushPending();
  const on = () => void flushPending();
  window.addEventListener("online", on);
  return () => window.removeEventListener("online", on);
}
