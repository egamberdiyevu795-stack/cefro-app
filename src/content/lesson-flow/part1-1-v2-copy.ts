import { msgs } from "./shared";
import type { Item } from "./types";

/**
 * Part 1.1 v2 (Umid, 28 Dec: the free AI test comes right after the answer formula). The seven new lines Umid writes
 * (doc "Part 1.1 v2", lines marked NEW). Until he sends a line it stays empty and its place shows nothing; an empty button
 * label keeps the button it replaces.
 */
export const PART11_V2_NEW = {
  /** Lesson 0, screen 1: the free AI score comes after lesson 3, about 12 minutes in. */
  lesson0Promise: "",
  /** Lesson 2, screen 1: the button that goes on without recording the first answer (none until written). */
  baselineSkip: "",
  /** Lesson 2, last screen: the next lesson is the free AI test, 3 questions with the formula, a real score. */
  lesson2Next: "",
  /** The test (lesson 3), screen 1: this is a free AI score, and it shows what to learn next. */
  testOpening: "",
  /** The test's result page: the full method continues in lessons 4–7. */
  resultLine: "",
  /** The 5 structures (lesson 4), screen 1: these structures turn a 4 into a 5. */
  structuresOpening: "",
  /** The last lesson's button: on to Part 1.2. Empty: "Bosh sahifaga" to Home. */
  finalButton: "",
} as const;

/** A new line as a chat message, or nothing while it is empty. */
export const newLine = (text: string): Item[] => (text ? msgs(text) : []);
