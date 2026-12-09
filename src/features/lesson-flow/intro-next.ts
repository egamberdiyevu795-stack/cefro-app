import { getLessonFlow } from "@/content/lesson-flow";

/**
 * The one-time intro's `?next=` (9 Dec audit): a new student who opens Part 1.2 is sent to the intro first, and its last
 * button ("Boshladik") must then open Part 1.2, not always Part 2 lesson 0. Only another lesson page of this app counts
 * (never an outside link, never the intro itself or a shortcut); anything else: undefined, and the intro keeps its own next.
 */
export function introNext(next: string | undefined): string | undefined {
  const step = next?.match(/^\/learn\/([a-z0-9-]+)$/)?.[1];
  if (!step || step === "intro" || step.startsWith("shortcut")) return undefined;
  return getLessonFlow(step) ? next : undefined;
}
