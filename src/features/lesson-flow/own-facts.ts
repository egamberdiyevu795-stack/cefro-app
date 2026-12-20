import type { Facts } from "@/content/lesson-flow/part1-1-pieces";
import { readOwn, saveOwn } from "./progress";

/** Until 20 Dec the facts lived in this tab only; a tab still open from then keeps them. */
const OLD_FACTS_KEY = "cefro-p11-facts";

/** The student's facts (typed in lesson 3), kept with their lesson progress. */
export function loadFacts(): Facts {
  const kept = readOwn().facts?.v;
  if (kept) return kept as Facts;
  try {
    return (JSON.parse(window.sessionStorage.getItem(OLD_FACTS_KEY) ?? "null") as Facts | null) ?? {};
  } catch {
    return {};
  }
}

export function saveFacts(facts: Facts): void {
  saveOwn({ facts: { v: facts as Record<string, string>, at: Date.now() } });
}
