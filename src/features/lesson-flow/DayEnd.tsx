"use client";

import { useEffect, useState } from "react";
import { DAY_PLAN, DAY_PLAN_COPY as COPY } from "@/content/lesson-flow/day-plan";
import { examPartLabel } from "@/domain/speaking/exam-part";
import { growthEvent } from "@/features/growth/events";
import { useLessonProgress } from "./LessonsMap";
import { dayEndView, type DayEndView } from "./day-plan";
import { streakDays, streakWeek } from "./streak";

const SENT_KEY = "cefro.dayCompleted.v1";

/**
 * Under a finished lesson that finishes a day of the daily plan (Umid, 27 Dec; design screen 4): "N-kun tugadi" and
 * tomorrow's day, so the student knows what comes next and when. Nothing for a lesson in the middle of a day (the day's
 * goal of 3 lessons below it already says how far today is). `count` false: the student came back to a finished lesson,
 * so the card shows but no event is sent.
 */
/**
 * Two steps (Umid, 29 Dec, after Duolingo: lesson result → "Continue" → the streak and "I'm committed"): `revealed` false
 * shows nothing (the lesson's own end and its button come first); true shows the day's end with the part's days and
 * tomorrow, "Ertaga" large. onFinished tells the player the day ended, so its buttons change.
 */
export function DayEnd({ owner, step, count, revealed = true, onFinished }: { owner: string; step: string; count: boolean; revealed?: boolean; onFinished?: (v: { part: string; day: number }) => void }) {
  const progress = useLessonProgress(owner);
  const [view, setView] = useState<DayEndView | null>(null);
  const [streak, setStreak] = useState<{ n: number; week: ReturnType<typeof streakWeek> } | null>(null);
  // A string, so the effect runs when the finished lessons change, not on every render.
  const doneKey = progress ? JSON.stringify(progress.done) : null;
  useEffect(() => {
    if (doneKey === null) return;
    const done = JSON.parse(doneKey) as Record<string, number>;
    const now = Date.now();
    const v = dayEndView(step, done, now);
    // This lesson counts as today's even before its save comes back.
    const s = { n: Math.max(1, streakDays({ ...done, [step]: done[step] ?? now }, now)), week: streakWeek(now) };
    const timer = window.setTimeout(() => {
      setView(v);
      setStreak(s);
    }, 0);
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
    if (view?.finished) onFinished?.({ part: view.part, day: view.day.n });
  }, [view, onFinished]);

  if (!view?.finished || !revealed) return null;
  const days = DAY_PLAN[view.part].length;
  // Duolingo's streak screen, in its order and rhythm (29 Dec): the number first, then the row of days with today ticked,
  // then the line; tomorrow's card last. Each part comes in a little after the one before (lesson-pop with a delay; reduced
  // motion shows them at once).
  return (
    <div className="grid gap-3" data-testid="day-end" role="status">
      <div className="rounded-card bg-card px-5 py-5 text-center shadow-card">
        <p className="lesson-pop text-display font-bold leading-none text-fg" data-testid="day-end-streak">
          {streak?.n ?? 1}
        </p>
        <p className="lesson-pop mt-1 text-lead font-semibold text-fg" style={{ animationDelay: "150ms" }}>
          {COPY.streakUnit}
        </p>
        <div className="lesson-pop mt-4 flex justify-center gap-3" style={{ animationDelay: "450ms" }} aria-hidden="true">
          {(streak?.week ?? []).map((d) => (
            <span key={d.label} className="flex flex-col items-center gap-1">
              <span className={d.today ? "text-caption font-semibold text-fg" : "text-caption text-fg-muted"}>{d.label}</span>
              <span className={d.today ? "inline-flex size-7 items-center justify-center rounded-full bg-accent text-caption font-bold text-on-primary" : "size-7 rounded-full bg-well"}>
                {d.today ? "✓" : ""}
              </span>
            </span>
          ))}
        </div>
        <p className="lesson-pop mt-4 text-label text-fg-muted" style={{ animationDelay: "750ms" }}>
          {COPY.streakLine}
        </p>
        <p className="lesson-pop mt-2 text-caption text-fg-muted" style={{ animationDelay: "750ms" }} data-testid="day-end-count">
          {examPartLabel(view.part)} · {COPY.daysDone(view.day.n, days)}
        </p>
      </div>
      {view.tomorrow && (
        <div className="lesson-pop rounded-card bg-primary px-5 py-4 text-on-primary" style={{ animationDelay: "1050ms" }} data-testid="day-end-tomorrow">
          <p className="text-title font-bold">
            {COPY.tomorrowWord} <span className="text-label font-normal opacity-75">· {COPY.tomorrowDay(view.tomorrow.n)}</span>
          </p>
          <p className="mt-1 text-lead font-semibold">{view.tomorrow.title}</p>
          <p className="mt-1 text-label opacity-75">
            {[view.tomorrow.lessons.length > 1 && COPY.lessons(view.tomorrow.lessons.length), COPY.aboutMinutes(view.tomorrow.minutes)].filter(Boolean).join(" · ")}
          </p>
        </div>
      )}
    </div>
  );
}
