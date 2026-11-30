import { cx } from "./cx";
import { Icon } from "./Icon";

/**
 * The only attempt status: "Baholanmoqda…" (hourglass) while an answer is being processed. A scored attempt shows its
 * level instead; there is no Passed/Failed. Grey glyph + dark word, never colour.
 */
export function ScoringLabel({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 text-label text-fg", className)}>
      <Icon name="scoring" size={14} className="text-fg-subtle" />
      Baholanmoqda…
    </span>
  );
}

/** Small lime pill for a positive change ("Up from A2"). Only for improvements. */
export function DeltaLabel({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <span aria-label={label} className="inline-flex h-6 items-center rounded-full bg-lime px-2.5 text-caption font-medium text-on-lime">
      {children}
    </span>
  );
}

/** The demo label's words, shared with the tests: on a result built from mock data, and on a page in mock mode. */
export const DEMO_RESULT_TEXT = "Namuna natija. Javobingiz baholanmagan.";
export const DEMO_MODE_TEXT = "Namuna rejimi. Javobingiz baholanmaydi.";
/** On pages that list the demo student's attempts in mock mode (dashboard, History). */
export const DEMO_DATA_TEXT = "Namuna rejimi. Bular namuna urinishlar, sizniki emas.";
/** On Profile and Settings in mock mode: the demo student's account, where nothing is ever changed. */
export const DEMO_CHANGES_TEXT = "Namuna rejimi. O’zgarishlar saqlanmaydi.";
/** On the demo teacher's pages: a made-up class and students. */
export const DEMO_CLASS_TEXT = "Namuna rejimi. Sinf va o’quvchilar o’ylab topilgan; o’zgarishlar saqlanmaydi.";
/** On the sign-in and Create account pages in mock mode: the form is shown, but nothing is sent. */
/** In the lessons (mock mode): the same, in Uzbek like every lesson screen. */
export const DEMO_LESSON_TEXT = "Namuna rejimi. Hech narsa saqlanmaydi.";
export const DEMO_ENTRY_TEXT = "Namuna rejimi. Bu yerda kiritganingiz yuborilmaydi.";

/**
 * Marks a screen that shows mock data, so a tester never mistakes a saved demo score for their own. `result` (default)
 * on the result prototype's screens; `mode` on the practice page and the task list in mock mode, where nothing has been
 * scored yet; `data` on the dashboard and History in mock mode, which show the demo student's attempts; `changes` on
 * Profile and Settings in mock mode, where nothing the tester does is saved; `class` on the demo teacher's pages; `entry` on sign-in and Create account in mock mode.
 * A grey `well` pill with an info glyph and dark words: not a button, no colour. Off a card (on the page background)
 * pass `className="bg-card"` so the pill still shows. Never shown on a real result.
 */
export function DemoLabel({ variant = "result", className }: { variant?: "result" | "mode" | "data" | "changes" | "class" | "entry" | "lesson"; className?: string }) {
  return (
    <p
      role="note"
      data-testid="demo-label"
      className={cx("inline-flex items-center gap-1.5 rounded-full bg-well px-2.5 py-1 text-label font-medium text-fg", className)}
    >
      <Icon name="info" size={14} className="shrink-0 text-fg-subtle" />
      {variant === "mode"
        ? DEMO_MODE_TEXT
        : variant === "data"
          ? DEMO_DATA_TEXT
          : variant === "changes"
            ? DEMO_CHANGES_TEXT
            : variant === "class"
              ? DEMO_CLASS_TEXT
              : variant === "lesson"
                ? DEMO_LESSON_TEXT
                : variant === "entry"
                  ? DEMO_ENTRY_TEXT
                  : DEMO_RESULT_TEXT}
    </p>
  );
}
