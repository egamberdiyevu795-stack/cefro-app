"use client";

import { useEffect, useState } from "react";
import { DAY_PLAN_COPY as COPY } from "@/content/lesson-flow/day-plan";
import { examPartLabel } from "@/domain/speaking/exam-part";
import { growthEvent } from "@/features/growth/events";
import { useLessonProgress } from "./LessonsMap";
import { dayEndView, type DayEndView } from "./day-plan";

const SENT_KEY = "cefro.dayCompleted.v1";

/**
 * Under a finished lesson that finishes a day of the daily plan (Umid, 27 Dec; design screen 4): "N-kun tugadi" and
 * tomorrow's day, so the student knows what comes next and when. Nothing for a lesson in the middle of a day (the day's
 * goal of 3 lessons below it already says how far today is). `count` false: the student came back to a finished lesson,
 * so the card shows but no event is sent.
 */
export function DayEnd({ owner, step, count, onFinished }: { owner: string; step: string; count: boolean; onFinished?: () => void }) {
  const progress = useLessonProgress(owner);
  const [view, setView] = useState<DayEndView | null>(null);
  // A string, so the effect runs when the finished lessons change, not on every render.
  const doneKey = progress ? JSON.stringify(progress.done) : null;
  useEffect(() => {
    if (doneKey === null) return;
    const v = dayEndView(step, JSON.parse(doneKey) as Record<string, number>, Date.now());
    const timer = window.setTimeout(() => setView(v), 0);
    return () => window.clearTimeout(timer);
  }, [doneKey, step]);

  useEffect(() => {
    if (!view?.finished || !count) return;
    const key = `${view.part}:${view.day.n}`;
    try {
      const sent: string[] = JSON.parse(window.localStorage.getItem(SENT_KEY) ?? "[]");
      if (sent.includes(key)) return;
      window.localStorage.setItem(SENT_KEY, JSON.stringify([...sent, key].slice(-30)));
    } catch {
      // Storage refused: send it anyway (at worst twice).
    }
    growthEvent("day_completed", { part: view.part, day: view.day.n });
  }, [view, count]);

  // The lesson's own button turns into "today is enough" when the day ends (Umid, 29 Dec: a big "4-darsga o’tish" under
  // "Bugungi maqsad bajarildi" and "Ertaga · 2-kun" said the opposite of the cards).
  useEffect(() => {
    if (view?.finished) onFinished?.();
  }, [view, onFinished]);

  if (!view?.finished) return null;
  return (
    <div className="lesson-pop grid gap-3" data-testid="day-end" role="status">
      <div className="rounded-card bg-card px-5 py-4 text-center shadow-card">
        <p className="text-title font-bold text-fg">{COPY.dayFinished(view.day.n)}</p>
        <p className="mt-0.5 text-label text-fg-muted">
          {examPartLabel(view.part)} · {view.day.title}
        </p>
      </div>
      {view.tomorrow && (
        <div className="rounded-card bg-primary px-5 py-4 text-on-primary" data-testid="day-end-tomorrow">
          <p className="text-label opacity-75">{COPY.tomorrowCard(view.tomorrow.n)}</p>
          <p className="mt-1 text-title font-bold">{view.tomorrow.title}</p>
          <p className="mt-1 text-label opacity-75">
            {[view.tomorrow.lessons.length > 1 && COPY.lessons(view.tomorrow.lessons.length), COPY.aboutMinutes(view.tomorrow.minutes)].filter(Boolean).join(" · ")}
          </p>
        </div>
      )}
    </div>
  );
}
