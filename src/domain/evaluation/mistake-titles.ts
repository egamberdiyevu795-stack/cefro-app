import { MISTAKE_FALLBACK, MISTAKE_TITLES, SKILL_NAMES } from "@/content/copy/uz";

/**
 * The student sees the evaluator's repeated-mistake names only as titles from ONE fixed Uzbek list (content/copy/uz.ts,
 * `MISTAKE_TITLES`). The prompt asks the model to use these titles exactly (prompts/feedback-rules.ts); whatever it writes
 * otherwise, and every result stored before (English names such as "Missing -s after he/she/it"), is mapped here: an
 * exact title, else the first title whose keyword the name contains, else the fallback for its type. Pure.
 */
export type MistakeType = "grammar" | "vocabulary";

export function mistakeTitle(name: string, type: MistakeType): string {
  const trimmed = name.trim();
  const exact = MISTAKE_TITLES.find((t) => t.title.toLowerCase() === trimmed.toLowerCase());
  if (exact) return exact.title;
  const text = ` ${trimmed.toLowerCase().replace(/[‘'`]/g, "’")} `;
  const sameType = MISTAKE_TITLES.filter((t) => t.type === type);
  const hit = sameType.find((t) => t.keys.some((k) => text.includes(k))) ?? MISTAKE_TITLES.find((t) => t.keys.some((k) => text.includes(k)));
  return hit?.title ?? MISTAKE_FALLBACK[type];
}

/** Every title the model may use, for the prompt. */
export const MISTAKE_TITLE_LIST: readonly string[] = MISTAKE_TITLES.map((t) => t.title);

export { SKILL_NAMES };
