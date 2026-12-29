"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, PillButton, cx } from "@/components/ds";
import { DAY_PLAN_COPY as COPY, PLAN_PART_NAMES } from "@/content/lesson-flow/day-plan";
import type { LessonProgress } from "@/domain/lessons/progress";
import { examPartLabel } from "@/domain/speaking/exam-part";
import { mockLink } from "@/features/demo/demo-mode";
import { growthEvent } from "@/features/growth/events";
import { useLessonProgress } from "./LessonsMap";
import { LessonsCard } from "./LessonsCard";
import { SPEAKING_INTRO_STEP } from "@/content/lesson-flow/speaking-intro";
import { dayOfStep, PART_TONE, partPlan, todayView, TOTAL_DAYS, type DayView } from "./day-plan";

/**
 * Home's "Bugun" card with the daily plan on (Umid, 28 Dec: design A): a card in the part's own colour, as on Darslar, with
 * today's day of the 13, the part in large type and the day's topic smaller under it (Umid, 29 Dec: a day's own title said nothing to a
 * student who has not opened it), its lessons and minutes, one bar per lesson and one black button; under
 * it one line with tomorrow's day and the way to every lesson. When today's day is already finished, the card says so and
 * offers tomorrow's day now. The server's copy of the student's progress draws it first, so it does not jump.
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
  const doneToday = view.kind === "done-today";
  const tomorrow = doneToday ? null : (plan.days.slice(day.n).find((d) => d.state !== "done") ?? null);
  const link = (href: string) => mockLink(href, demo);
  const label = doneToday ? COPY.startTomorrowNow : day.started || day.doneLessons > 0 ? COPY.continue : COPY.start;

  return (
    <div className={cx("flex flex-col gap-1", className)} data-testid="today-card" data-kind={view.kind} data-main="1" lang="uz">
      <section className={cx("flex flex-col gap-[18px] rounded-[28px] px-[22px] pb-5 pt-[22px]", PART_TONE[day.part])} aria-labelledby="today-card-title">
        <p className="flex items-center justify-between gap-3 text-label">
          <span className="font-semibold">{doneToday ? COPY.doneToday : COPY.todayOf(view.dayNumber, TOTAL_DAYS)}</span>
          <span className="text-right opacity-75">{PLAN_PART_NAMES[day.part]}</span>
        </p>
        <div>
          {doneToday && <p className="text-label opacity-75">{COPY.tomorrow}</p>}
          <h2 id="today-card-title" className="text-heading font-bold tracking-[-0.02em]" data-testid="today-card-title">
            {examPartLabel(day.part)}
          </h2>
          <p className="mt-0.5 text-title font-semibold" data-testid="today-card-topic">{day.title}</p>
          <p className="mt-1 text-body opacity-85">{[day.lessons.length > 1 && COPY.lessons(day.lessons.length), COPY.aboutMinutes(day.minutes)].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="flex gap-1.5" aria-label={COPY.lessonsDone(day.doneLessons, day.lessons.length)}>
            {day.lessons.map((l) => (
              <span key={l.step} className="h-1.5 rounded-full" style={{ width: 28, background: progress.done[l.step] ? "currentColor" : "rgb(21 21 23 / 0.15)" }} />
            ))}
          </span>
          <StartButton day={day} href={link(day.href)} label={label} />
        </div>
      </section>
      <p className="flex min-h-11 items-center justify-between gap-3 px-2 text-label">
        <span className="min-w-0 truncate text-fg-muted">{tomorrow ? `${COPY.tomorrow}: ${tomorrow.title}` : ""}</span>
        <Link href={link("/lessons")} className="flex shrink-0 items-center gap-0.5 font-semibold text-fg" data-testid="today-card-all">
          {COPY.allLessons}
          <Icon name="chevronRight" size={16} />
        </Link>
      </p>
    </div>
  );
}

function StartButton({ day, href, label }: { day: DayView; href: string; label: string }) {
  return (
    <PillButton
      href={href}
      onClick={() => growthEvent("day_plan_start_tapped", { part: day.part, day: day.n, from: "home" })}
    >
      {label}
    </PillButton>
  );
}
