/** What the student's phone remembers between visits (this browser only; never sent anywhere). Best effort. */
export interface Progress {
  v: 1;
  details: Record<string, string>;
  /** Lessons finished: "0", "1", "2", "3a", "3b", "4", "5", "6", "7", "8". */
  done: Record<string, true>;
  /** Clean runs per chunk (no peeks, no retries): drives "ready" and the fading cues. */
  clean: Record<string, number>;
  /** Cards practised in the ladder (task ids). */
  practised: Record<string, true>;
}

const KEY = "cefro.part2.v1";
export const emptyProgress = (): Progress => ({ v: 1, details: {}, done: {}, clean: {}, practised: {} });

export function loadProgress(): Progress {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw) as Partial<Progress>;
    if (p.v !== 1) return emptyProgress();
    return { ...emptyProgress(), ...p } as Progress;
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress: Progress): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Private mode or storage off: the course still works for this visit.
  }
}
