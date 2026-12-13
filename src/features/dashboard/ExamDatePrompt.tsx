"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState } from "react";
import { useHydrated } from "@/components/ds/useHydrated";
import { PillAction, cx, styles } from "@/components/ds";
import { FIELD } from "@/features/account/fields";
import { markShown, mayOpen } from "@/features/growth/Popup";
import { isCalendarDay, type ExamDateState } from "@/domain/exam-date";
import type { ExamWhen } from "@/content/lesson-flow/speaking-intro";

// DRAFT (Umid to approve), 13 Dec.
export const EXAM_PROMPT_COPY = {
  title: "Speaking imtihoni sanasi",
  hint: "Yozma imtihon emas, og‘zaki (speaking) qismi. Sanaga qarab darslar va eslatmalarni moslaymiz.",
  save: "Saqlash",
  notYet: "Hali bilmayman",
  failed: "Saqlanmadi. Internetni tekshirib, qayta urinib ko‘ring.",
} as const;

const SNOOZE_KEY = "cefro.examPrompt.snoozedUntil";
const POPUP_ID = "exam-date";
const DAY_MS = 86_400_000;

/**
 * How long "Hali bilmayman" keeps the question away (owner, 13 Dec): students often learn their speaking day only about a
 * week before, so we keep asking. Close exams (under a month, by the intro's range answer) every day; otherwise every 3 days.
 */
export function snoozeDays(range: ExamWhen | undefined): number {
  return range === "lt2w" || range === "lt1m" ? 1 : 3;
}

function snoozedUntil(): number {
  try {
    return Number(window.localStorage.getItem(SNOOZE_KEY) ?? "0") || 0;
  } catch {
    return 0;
  }
}

/**
 * The speaking exam date, asked on Home (owner, 13 Dec: without it reminders go out on the wrong days and students churn
 * without us knowing why). For a student with no date: a sheet over the page as Home opens, never inside a lesson. No ✕ and
 * no tap-outside close: the only ways out are Saqlash with a date, or the small "Hali bilmayman", which hides it for 1 or 3
 * days (`snoozeDays`). It counts as the visit's one pop-up, so it never stacks with the growth pop-ups.
 */
export function ExamDatePrompt({
  state,
  range,
  today,
  max,
  nowMs,
}: {
  /** The time the page was made (server), for the snooze check. */
  nowMs: number;
  state: ExamDateState;
  /** The intro's "Imtihoningizga qancha qoldi?" answer, if any. */
  range: ExamWhen | undefined;
  today: string;
  max: string;
}) {
  const router = useRouter();
  const inputId = useId();
  const hintId = useId();
  const hydrated = useHydrated();
  const [closed, setClosed] = useState(false);
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = state.kind !== "countdown";
  // Decided in the browser once the page is ready (the snooze and "one pop-up per visit" live in its storage).
  const wanted = useMemo(() => hydrated && missing && nowMs >= snoozedUntil() && mayOpen(POPUP_ID, Number.POSITIVE_INFINITY), [hydrated, missing, nowMs]);
  const open = wanted && !closed;
  const setOpen = (value: boolean) => setClosed(!value);

  useEffect(() => {
    if (open) markShown(POPUP_ID);
  }, [open]);

  if (!open) return null;

  const notYet = () => {
    try {
      window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + snoozeDays(range) * DAY_MS));
    } catch {
      // Storage blocked: it simply asks again next time.
    }
    setOpen(false);
  };

  const save = async () => {
    if (!isCalendarDay(date) || date < today || date > max) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/exam-date", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date }) });
      if (!res.ok) throw new Error(String(res.status));
      setOpen(false);
      router.refresh();
    } catch {
      setError(EXAM_PROMPT_COPY.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-fg/30 sm:items-center" data-testid="exam-date-prompt">
      <div role="dialog" aria-modal="true" aria-labelledby={`${inputId}-title`} className="w-full max-w-md rounded-t-2xl bg-card p-5 pb-6 shadow-card sm:rounded-2xl">
        <h2 id={`${inputId}-title`} className="text-title font-medium tracking-[-0.01em] text-fg">
          {EXAM_PROMPT_COPY.title}
        </h2>
        <p id={hintId} className="mt-1 text-body text-fg-muted">
          {EXAM_PROMPT_COPY.hint}
        </p>
        <label htmlFor={inputId} className="sr-only">
          {EXAM_PROMPT_COPY.title}
        </label>
        <input
          id={inputId}
          type="date"
          min={today}
          max={max}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-describedby={hintId}
          autoFocus
          className={cx(FIELD, "mt-4 w-full")}
          data-testid="exam-prompt-input"
        />
        {error && (
          <p role="alert" className="mt-2 text-label text-danger">
            {error}
          </p>
        )}
        <PillAction type="button" size="lg" className="mt-4 w-full" disabled={busy || !isCalendarDay(date)} onClick={() => void save()}>
          {EXAM_PROMPT_COPY.save}
        </PillAction>
        <button
          type="button"
          onClick={notYet}
          className={cx("mx-auto mt-3 block min-h-9 px-2 text-caption text-fg-subtle underline underline-offset-4 hover:text-fg-muted", styles.FOCUS_RING)}
          data-testid="exam-prompt-not-yet"
        >
          {EXAM_PROMPT_COPY.notYet}
        </button>
      </div>
    </div>
  );
}
