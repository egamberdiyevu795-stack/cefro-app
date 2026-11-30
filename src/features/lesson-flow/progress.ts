import type { ExtraDetails, StartDetails } from "@/domain/part2/start-details";

/*
 * Lesson progress, kept in this browser (localStorage), one store per student (`owner`: the account id, or "demo" in
 * mock mode, so two accounts on one phone never mix):
 *   - which lessons are finished (the "Darslar" map: done / current / next),
 *   - where an unfinished lesson was left (✕ "Natijangiz saqlanadi": reopening continues from the same screen, with the
 *     answers given so far),
 *   - the newest details and extras the student typed, so the next lesson has them even when the save to the server is
 *     still waiting for the network (slow 3G).
 * Every read and write is wrapped: storage can be full, blocked or missing, and a lesson must never fail because of it.
 */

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
  at: number;
}

interface Store {
  /** Finished lesson steps, with when they were finished. */
  done: Record<string, number>;
  resume: Record<string, Resume>;
  details?: StartDetails;
  extras?: ExtraDetails;
}

const key = (owner: string) => `cefro-lessons:${owner}`;
const EMPTY: Store = { done: {}, resume: {} };

export function readStore(owner: string): Store {
  try {
    const raw = window.localStorage.getItem(key(owner));
    if (!raw) return { ...EMPTY, done: {}, resume: {} };
    const v = JSON.parse(raw) as Partial<Store>;
    return { done: v.done ?? {}, resume: v.resume ?? {}, details: v.details, extras: v.extras };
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

export function saveResume(owner: string, step: string, resume: Resume): void {
  writeStore(owner, (s) => ({ ...s, resume: { ...s.resume, [step]: resume } }));
}

export function readResume(owner: string, step: string): Resume | undefined {
  return readStore(owner).resume[step];
}

/** The lesson's last screen was reached: it is finished, and its next opening starts from the beginning. */
export function markDone(owner: string, step: string): void {
  writeStore(owner, (s) => {
    const resume = { ...s.resume };
    delete resume[step];
    return { ...s, done: { ...s.done, [step]: s.done[step] ?? Date.now() }, resume };
  });
}

export function saveTyped(owner: string, patch: { details?: StartDetails; extras?: ExtraDetails }): void {
  writeStore(owner, (s) => ({
    ...s,
    ...(patch.details && { details: { ...s.details, ...patch.details } }),
    ...(patch.extras && { extras: { ...s.extras, ...patch.extras } }),
  }));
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
    const res = await fetch(p.url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: p.body, signal: ctrl.signal });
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
