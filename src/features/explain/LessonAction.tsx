"use client";

import { PillButton } from "@/components/ds";
import { PracticeButton } from "@/features/shortcuts/ShortcutActions";
import { focusLessonHref, lessonStepHref, partOfStep } from "./href";
import type { Reason } from "./types";

/** The lesson button of a reason: the shortcut's practice sheet ("Mashq qilish") when an approved shortcut fits, else the binding-cap lesson. */
export function LessonAction({ reason, demo = false, taskId = null, lessonButton = true }: { reason: Pick<Reason, "shortcut" | "lesson">; demo?: boolean; taskId?: string | null; /** False when the page lists the part's lessons itself (QUICK_WINS): only a shortcut sheet shows here. */ lessonButton?: boolean }) {
  if (reason.shortcut) {
    return (
      <div data-testid="reason-shortcut" data-shortcut={reason.shortcut.id}>
        <p className="text-body font-semibold text-fg">{reason.shortcut.title}</p>
        <p className="mt-1 text-label text-fg-muted">{reason.shortcut.fix}</p>
        <PracticeButton shortcut={reason.shortcut.id} taskId={taskId} className="mt-2 w-full sm:w-auto" />
      </div>
    );
  }
  if (!lessonButton) return null;
  const part = partOfStep(reason.lesson.step);
  const href = part ? focusLessonHref(part, reason.lesson.step, demo) : lessonStepHref(reason.lesson.step, demo);
  return (
    <div data-testid="reason-lesson" data-step={reason.lesson.step}>
      <PillButton href={href} variant="quiet" icon="book" className="w-full sm:w-auto" label={reason.lesson.title}>
        {reason.lesson.title}
      </PillButton>
    </div>
  );
}
