"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, Icon, PillButton, cx } from "@/components/ds";
import { DAY_PLAN_COPY as COPY } from "@/content/lesson-flow/day-plan";
import type { LessonProgress } from "@/domain/lessons/progress";
import { examPartLabel } from "@/domain/speaking/exam-part";
import { mockLink } from "@/features/demo/demo-mode";
import { growthEvent } from "@/features/growth/events";
import { useLessonProgress } from "./LessonsMap";
import { LessonsCard } from "./LessonsCard";
import { SPEAKING_INTRO_STEP } from "@/content/lesson-flow/speaking-intro";
import { dayOfStep, partPlan, streak, todayView, TOTAL_DAYS, weekStrip, type DayView } from "./day-plan";

/**
 * Home's "Bugun" card with the daily plan on (Umid, 27 Dec; design screen 1): this week's days with a lesson, today's day
 * of the 13, its lessons and one black button, then tomorrow's day and the way to every lesson. When today's day is
 * already finished, the card says so and offers tomorrow's day now. Before the student's first page paint the server's
 * copy of their progress draws it, so it does not jump.
 */
export function TodayCard({ owner, demo, server, className }: { owner: string; demo: boolean; server?: LessonProgress; className?: string }) {
  const progress = useLessonProgress(owner, server);
  // The clock is read after the page is interactive, so the server's render and the browser's first one agree.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);
  if (!progress) return null;
  // A new student (no introduction and no part lesson yet), and one with every day of the part done: Home's usual lessons card.
  const started = Boolean(progress.done[SPEAKING_INTRO_STEP]) || Object.keys(progress.done).some((s) => dayOfStep(s) !== null);
  if (!started) return <LessonsCard owner={owner} demo={demo} server={server} main className={className} />;
  const input = { done: progress.done, resumeAt: progress.resumeAt };
  const at = now ?? Math.max(0, ...Object.values(progress.done));
  const view = todayView(progress.start, input, at);
  if (!view.day) return <LessonsCard owner={owner} demo={demo} server={server} main className={className} />;
  const day = view.day;
  const plan = partPlan(view.part, input);
  const tomorrow = view.kind === "done-today" ? null : (plan.days.slice(day.n).find((d) => d.state !== "done") ?? null);
  const week = weekStrip(progress.done, at);
  const inRow = streak(progress.done, at);
  const link = (href: string) => mockLink(href, demo);
  const doneToday = view.kind === "done-today";

  return (
    <Card className={cx("flex flex-col gap-4", className)} data-testid="today-card" data-kind={view.kind} data-main="1" lang="uz">
      <div>
        <div className="flex items-baseline justify-between">
          <span className="text-label text-fg-muted">{COPY.weekTitle}</span>
          {inRow > 0 && <span className="text-label font-semibold text-accent-strong">{COPY.streak(inRow)}</span>}
        </div>
        <ol className="mt-2 grid gap-1.5 text-center" style={{ gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }} aria-label={COPY.weekTitle}>
          {week.map((d) => (
            <li key={d.label} className="flex flex-col items-center gap-1.5">
              <span className="text-caption text-fg-muted">{d.label}</span>
              <span
                className={cx(
                  "flex size-8 items-center justify-center rounded-full text-caption font-semibold",
                  d.active ? "bg-accent text-white" : d.today ? "border-2 border-fg text-fg" : "bg-well text-fg-muted",
                )}
                aria-label={`${d.label} ${d.date}${d.active ? COPY.weekDone : ""}`}
              >
                {d.active ? <Icon name="check" size={14} /> : d.date}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="border-t border-line pt-4">
        <p className="text-label text-fg-muted">{doneToday ? COPY.doneToday : COPY.todayOf(view.dayNumber, TOTAL_DAYS)}</p>
        <span aria-hidden="true" className="mt-2 flex gap-[3px]">
          {Array.from({ length: TOTAL_DAYS }, (_, i) => (
            <span key={i} className={cx("h-1.5 flex-1 rounded-full", i < view.doneDays ? "bg-accent" : i === view.doneDays && !doneToday ? "bg-fg" : "bg-well")} />
          ))}
        </span>
        <p className="mt-4 text-caption font-semibold text-fg-muted">
          {doneToday ? `${COPY.tomorrow.toUpperCase()} · ` : ""}
          {examPartLabel(day.part).toUpperCase()}
        </p>
        <h2 className="mt-0.5 text-title font-bold text-fg" data-testid="today-card-title">
          {day.title}
        </h2>
        <p className="text-label text-fg-muted">{[day.lessons.length > 1 && COPY.lessons(day.lessons.length), COPY.aboutMinutes(day.minutes)].filter(Boolean).join(" · ")}</p>
        {!doneToday && day.lessons.length > 1 && (
          <ul className="mt-3 border-t border-line">
            {day.lessons.map((l, i) => {
              const done = Boolean(progress.done[l.step]);
              return (
                <li key={l.step} className={cx("flex items-center gap-3 py-2.5", i < day.lessons.length - 1 && "border-b border-line")}>
                  <span className={cx("flex size-6 shrink-0 items-center justify-center rounded-full", done ? "bg-accent text-white" : "border-2")} style={done ? undefined : { borderColor: "var(--color-selected)" }}>
                    {done && <Icon name="check" size={12} />}
                  </span>
                  <span className={cx("flex-1 text-body", done ? "text-fg-muted" : "text-fg")}>{l.title}</span>
                  {l.minutes !== undefined && <span className="text-label text-fg-muted">{COPY.minutes(l.minutes)}</span>}
                </li>
              );
            })}
          </ul>
        )}
        <StartButton day={day} href={link(day.href)} label={doneToday ? COPY.startTomorrowNow : day.started || day.doneLessons > 0 ? COPY.continue : COPY.start} />
      </div>

      <div className="border-t border-line">
        {tomorrow && (
          <p className="flex items-center gap-3 border-b border-line py-3">
            <span className="w-14 text-label text-fg-muted">{COPY.tomorrow}</span>
            <span className="flex-1 text-body text-fg">{tomorrow.title}</span>
            <span className="text-label text-fg-muted">{COPY.minutes(tomorrow.minutes)}</span>
          </p>
        )}
        <Link href={link("/lessons")} className="flex min-h-11 items-center justify-between py-3 text-body text-fg" data-testid="today-card-all">
          {COPY.allLessons}
          <Icon name="chevronRight" size={18} />
        </Link>
      </div>
    </Card>
  );
}

function StartButton({ day, href, label }: { day: DayView; href: string; label: string }) {
  return (
    <PillButton
      href={href}
      className="mt-4 w-full"
      onClick={() => growthEvent("day_plan_start_tapped", { part: day.part, day: day.n, from: "home" })}
    >
      {label}
    </PillButton>
  );
}
