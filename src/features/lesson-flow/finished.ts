/** Part 2 is marked finished (in this browser) when the student comes back from the retest result. */
export const PART2_FINISHED_KEY = "cefro-part2-finished";

export function markPart2Finished(): void {
  try {
    window.localStorage.setItem(PART2_FINISHED_KEY, new Date().toISOString());
  } catch {
    // Not remembered.
  }
}

export function isPart2Finished(): boolean {
  try {
    return window.localStorage.getItem(PART2_FINISHED_KEY) !== null;
  } catch {
    return false;
  }
}
