import type { LessonFlow, Screen } from "./types";

/*
 * The practice of each shortcut by weakness (decided 6 Dec, Umid): the 2–4 lesson screens that teach one weakness, the
 * last one a try of the same task. The result opens them in a sheet (features/shortcuts/ShortcutSheet.tsx); the student
 * never goes through the lesson list or into the whole lesson, and closing the sheet returns to the same result.
 *
 * A shortcut's screens are the lessons' own screens (same ids, same content), put in a row. They start fresh (Rule 1):
 * a sheet keeps no progress and reads no earlier answers. The shortcut ids are the ones of features/shortcuts/types.ts;
 * this file is content, so it names them as plain strings.
 */
export interface PracticeRef {
  step: string;
  screen: string;
}

const P11 = "part-1-1-lesson-";
const P12 = "part-1-2-lesson-";
const P2 = "part-2-lesson-";
const P3 = "part-3-lesson-";
const ref = (step: string, ...screens: string[]): PracticeRef[] => screens.map((screen) => ({ step, screen }));

export const SHORTCUT_PRACTICE: Record<string, readonly PracticeRef[]> = {
  p11_unanswered: [...ref(`${P11}1`, "p11-1-2"), ...ref(`${P11}2`, "p11-2-2", "p11-2-4b")],
  p11_first_sentence: [...ref(`${P11}1`, "p11-1-2", "p11-1-6"), ...ref(`${P11}2`, "p11-2-4b")],
  p11_language_a2: ref(`${P11}3`, "p11-3-1-learn", "p11-3-1-own", "p11-3-2-learn", "p11-3-2-own"),
  p12_one_picture: ref(`${P12}2`, "p12-2-2", "p12-2-3", "p12-2-6"),
  p12_better_words: ref(`${P12}2`, "p12-2-1", "p12-2-6"),
  p12_wrong_template: [...ref(`${P12}3`, "p12-3-1", "p12-3-3-sabab", "p12-3-5-1")],
  q3_time: [...ref(`${P2}7`, "l7-1"), ...ref(`${P2}6`, "l6-failing-speak")],
  q3_story: [...ref(`${P2}1`, "l1-6"), ...ref(`${P2}5`, "l5-1", "l5-2", "l5-3")],
  q1_details: ref(`${P2}2`, "l2-2", "l2-4", "l2-5"),
  q2_missing: ref(`${P2}4`, "l4-1", "l4-2", "l4-3"),
  too_short: ref(`${P2}3a`, "l3a-1", "l3a-2", "l3a-3"),
  story_off_card: ref(`${P2}bridge`, "bridge-6-1", "bridge-6-3-example", "bridge-6-4-say"),
  language_b1: ref(`${P2}3b`, "l3b-1", "l3b-2", "l3b-4"),
  p3_one_side: [...ref(`${P3}1`, "p3-1-2"), ...ref(`${P3}3`, "p3-3-build-1", "p3-3-say")],
  p3_reads_prompts: [...ref(`${P3}1`, "p3-1-4"), ...ref(`${P3}3`, "p3-3-1", "p3-3-say")],
  p3_no_intro_conclusion: [...ref(`${P3}2a`, "p3-2a-1", "p3-2a-r1"), ...ref(`${P3}2b`, "p3-2b-r1")],
  p3_against_late: ref(`${P3}4`, "p3-4-1", "p3-4-prep", "p3-4-speak"),
};

export const SHORTCUT_STEP_PREFIX = "shortcut:";
export const shortcutStep = (id: string): string => `${SHORTCUT_STEP_PREFIX}${id}`;

/**
 * The flow of a shortcut's sheet, built from the lessons' own screens (`lessonFlowOf` finds a lesson by its step).
 * The sheet's last screen is the last one of the list; the player gives it a button that closes the sheet.
 */
export function buildShortcutFlow(id: string, title: string, lessonFlowOf: (step: string) => LessonFlow | undefined): LessonFlow | undefined {
  const refs = SHORTCUT_PRACTICE[id];
  if (!refs) return undefined;
  const screens: Screen[] = [];
  for (const r of refs) {
    const screen = lessonFlowOf(r.step)?.screens.find((s) => s.id === r.screen);
    if (!screen) return undefined;
    // Left as the lesson wrote it, except what only makes sense inside the whole lesson: skipping for a plan, the "later" link, the finish marker.
    screens.push({ ...screen, skip: undefined, later: undefined, laterHref: undefined, finish: false, retry: undefined, skipTo: undefined });
  }
  if (screens.length) screens[screens.length - 1] = { ...screens[screens.length - 1], finish: true };
  return { step: shortcutStep(id), title, number: null, next: { href: "#" }, screens };
}
