"use client";

import { useId } from "react";
import { cx, styles } from "@/components/ds";
import { FIELD } from "@/features/account/fields";
import { addDays, daysBetween, isCalendarDay, MAX_DAYS_AHEAD, todayIn } from "@/domain/exam-date";
import { EXAM_DATE_UNKNOWN, examWhenFromDays } from "@/content/lesson-flow/speaking-intro";

// DRAFT (Umid to approve), 13 Dec: the labels of the speaking date question on the intro's last screen.
export const EXAM_DATE_COPY = {
  label: "Speaking imtihoni sanasi",
  hint: "Yozma imtihon emas, og‘zaki (speaking) qismi.",
  unknown: "Aniq sanani bilmayman",
  known: "Sanani bilaman",
} as const;

/**
 * Speakingga tanishtiruv, last screen (owner, 13 Dec): the speaking exam's exact date. A native date picker (the phone's
 * own calendar, works on old Android browsers and with screen readers), today to two years ahead. No Skip button: the
 * only other way on is the small grey "Aniq sanani bilmayman", which opens the range question ("Imtihoningizga qancha
 * qoldi?") under it. A picked date also answers that range for the rest of the lesson. Disabled until the page is ready.
 */
export function ExamDatePick({
  id,
  rangeId,
  value,
  hydrated,
  revisit,
  onSet,
}: {
  id: string;
  rangeId: string;
  /** The saved answer: a "YYYY-MM-DD" date, "unknown", or nothing yet. */
  value: string | undefined;
  hydrated: boolean;
  revisit: boolean;
  onSet: (id: string, value: string) => void;
}) {
  const inputId = useId();
  const hintId = useId();
  const today = todayIn(new Date());
  const max = addDays(today, MAX_DAYS_AHEAD);
  const unknown = value === EXAM_DATE_UNKNOWN;
  const disabled = !hydrated || revisit;

  const pick = (day: string) => {
    if (!isCalendarDay(day) || day < today || day > max) return;
    onSet(id, day);
    onSet(rangeId, examWhenFromDays(daysBetween(today, day)));
  };

  return (
    <div className="rounded-card bg-card p-4 shadow-card" data-testid="exam-date-pick">
      {unknown ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onSet(id, "");
            onSet(rangeId, "");
          }}
          className={cx("text-label text-fg-muted underline underline-offset-4 hover:text-fg", styles.FOCUS_RING)}
          data-testid="exam-date-known"
        >
          {EXAM_DATE_COPY.known}
        </button>
      ) : (
        <>
          <label htmlFor={inputId} className="block text-body font-medium text-fg">
            {EXAM_DATE_COPY.label}
          </label>
          <p id={hintId} className="mt-0.5 text-caption text-fg-muted">
            {EXAM_DATE_COPY.hint}
          </p>
          <input
            id={inputId}
            type="date"
            min={today}
            max={max}
            value={isCalendarDay(value) ? value : ""}
            onChange={(e) => pick(e.target.value)}
            disabled={disabled}
            aria-describedby={hintId}
            className={cx(FIELD, "mt-3 w-full")}
            data-testid="exam-date-input"
          />
          {/* Deliberately small and quiet (owner, 13 Dec): the date is what we want; this is only for those who truly don't know. */}
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onSet(id, EXAM_DATE_UNKNOWN);
              onSet(rangeId, "");
            }}
            className={cx("mx-auto mt-3 block min-h-9 px-2 text-caption text-fg-subtle underline underline-offset-4 hover:text-fg-muted", styles.FOCUS_RING)}
            data-testid="exam-date-unknown"
          >
            {EXAM_DATE_COPY.unknown}
          </button>
        </>
      )}
    </div>
  );
}
