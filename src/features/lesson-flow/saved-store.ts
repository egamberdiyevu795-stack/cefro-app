import type { ChunkKey, StudentDetails } from "@/content/lesson-flow";

/*
 * What the student enters in the lessons (their details, which chunks need another look) is saved in this browser so
 * every later lesson can use it. Nothing is sent anywhere. A tiny external store for useSyncExternalStore.
 */
export interface SavedLesson {
  details: StudentDetails;
  review: Partial<Record<ChunkKey, boolean>>;
  /** How many times the join round was said: the cue words fade as it grows. */
  joinRuns: number;
}

export const SAVED_KEY = "cefro-lesson-p2";
const EMPTY: SavedLesson = { details: {}, review: {}, joinRuns: 0 };
const EVENT = "cefro-lesson-saved";

let cacheRaw: string | null = null;
let cacheValue: SavedLesson = EMPTY;

function parse(raw: string | null): SavedLesson {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Partial<SavedLesson>;
    return {
      details: v.details && typeof v.details === "object" ? v.details : {},
      review: v.review && typeof v.review === "object" ? v.review : {},
      joinRuns: typeof v.joinRuns === "number" ? v.joinRuns : 0,
    };
  } catch {
    return EMPTY;
  }
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(SAVED_KEY);
  } catch {
    return cacheRaw;
  }
}

export function getSaved(): SavedLesson {
  const raw = readRaw();
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cacheValue = parse(raw);
  }
  return cacheValue;
}

export const getServerSaved = (): SavedLesson => EMPTY;

export function subscribeSaved(on: () => void): () => void {
  window.addEventListener(EVENT, on);
  window.addEventListener("storage", on);
  return () => {
    window.removeEventListener(EVENT, on);
    window.removeEventListener("storage", on);
  };
}

/** Saves a change. If the browser will not store it, it still lasts for this visit. */
export function updateSaved(change: (current: SavedLesson) => SavedLesson): void {
  const next = change(getSaved());
  const raw = JSON.stringify(next);
  cacheRaw = raw;
  cacheValue = next;
  try {
    window.localStorage.setItem(SAVED_KEY, raw);
  } catch {
    // Kept in memory only.
  }
  window.dispatchEvent(new Event(EVENT));
}
