import { getLessonFlow } from "@/content/lesson-flow";
import { shortcutStep } from "@/content/lesson-flow/shortcut-flows";
import { isApproved } from "./approval";
import { SHORTCUT_COPY } from "./copy";
import { SHORTCUTS } from "./registry";
import type { Detection, ShortcutId, ShortcutInput, ShortcutSpec, ShortcutView } from "./types";

export type { Detection, ShortcutId, ShortcutInput, ShortcutSpec, ShortcutView } from "./types";
export { isApproved } from "./approval";

/** At most this many shortcuts on a result (decided 6 Dec). */
export const MAX_SHORTCUTS = 2;

export interface Firing {
  spec: ShortcutSpec;
  detection: Detection;
}

/** Every detector of the input's part that fires, in the order the fastest-gain rule gives: tier 1 first, then the table's order. */
export function firings(input: ShortcutInput, only?: ReadonlySet<ShortcutId>): Firing[] {
  const found: Firing[] = [];
  SHORTCUTS.forEach((spec, order) => {
    if (spec.part !== input.part || (only && !only.has(spec.id))) return;
    const detection = spec.detect(input);
    if (detection) found.push({ spec, detection });
    void order;
  });
  return found.sort((a, b) => a.spec.tier - b.spec.tier || SHORTCUTS.indexOf(a.spec) - SHORTCUTS.indexOf(b.spec));
}

function viewOf({ spec, detection }: Firing): ShortcutView {
  const copy = SHORTCUT_COPY[spec.id];
  const title = spec.lesson.title ?? getLessonFlow(spec.lesson.step)?.title ?? spec.lesson.step;
  return {
    id: spec.id,
    title: copy.title,
    saw: { label: copy.sawLabel, quote: detection.quote },
    cost: copy.cost,
    fix: copy.fix,
    words: copy.words,
    lesson: { step: spec.lesson.step, title },
    practiceStep: shortcutStep(spec.id),
  };
}

/** The shortcuts a result shows: the approved detectors that fire, the first two by the fastest-gain rule. */
export function detectShortcuts(input: ShortcutInput): ShortcutView[] {
  const approved = new Set(SHORTCUTS.filter((s) => isApproved(s.id)).map((s) => s.id));
  return firings(input, approved).slice(0, MAX_SHORTCUTS).map(viewOf);
}
