"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Card, Icon, PageTitle, PillButton, cx } from "@/components/ds";
import { DAY_PLAN_COPY as COPY, INTRO_STEP, PLAN_PART_NAMES as PART_NAMES, PLAN_PART_ORDER } from "@/content/lesson-flow/day-plan";
import type { LessonProgress } from "@/domain/lessons/progress";
import { parsePlan, PLAN_PARTS } from "@/domain/speaking/score-plan";
import { examPartLabel, type ExamPartId } from "@/domain/speaking/exam-part";
import { mockLink } from "@/features/demo/demo-mode";
import { onPostHog } from "@/features/growth/posthog-client";
import { useLessonProgress } from "./LessonsMap";
import { chosenPart, DEFAULT_PART, doneDaysTotal, partPlan, partsInOrder, TOTAL_DAYS, type DayView } from "./day-plan";
import { readStore, saveStartPart } from "./progress";

/** Each part's card colour: the design system's own soft fills (lime, blue, purple, green). */
const CARD_TONE: Record<ExamPartId, string> = {
  "1.1": "bg-lime text-on-lime",
  "1.2": "bg-accent-soft text-fg",
  "2": "bg-detail-soft text-fg",
  "3": "bg-good text-fg",
};

/** The part a student who does not know where to start is pointed to (Umid, 9 Dec: "Part 1.2 dan boshlang"). */
const RECOMMENDED: ExamPartId = DEFAULT_PART;
const NUDGE_KEY = "cefro.dayPlan.nudged.v1";
const CARD_STEP = 312; // card width 300 + gap 12

/**
 * This page's own styles, written into the page (not globals.css, which every page inlines): the row of cards snaps and has
 * no scrollbar; the chosen card settles back to full size on the one curve; the sheet's backdrop. Reduce motion: none of it moves.
 */
const STYLES = `.day-plan-strip{scrollbar-width:none;scroll-behavior:smooth}
.day-plan-strip::-webkit-scrollbar{display:none}
.day-plan-card,.day-plan-dot{transition:transform .3s var(--ease-settle),opacity .3s,width .3s var(--ease-settle)}
.day-plan-sheet::backdrop{background:rgb(21 21 23/.4)}
@media (prefers-reduced-motion:reduce){.day-plan-card,.day-plan-dot{transition:none}.day-plan-strip{scroll-behavior:auto}}`;

/**
 * The Darslar tab with the daily plan on (Umid, 27 Dec; design 5C): one card per part that the student swipes, which snaps
 * to the nearest card, and below it the chosen part's days, today's with "Boshlash". "Tartib" sets the part that comes
 * first (the same choice as the last screen of "Speakingga tanishtiruv"). Nothing is locked: every day opens.
 */
export function DayPlanCourse({ owner, demo, server }: { owner: string; demo: boolean; server?: LessonProgress }) {
  // PostHog directly (not features/growth/events, which brings more code to this page); the demo sends nothing.
  const growthEvent = (name: string, properties: Record<string, string | number>) => {
    if (!demo) onPostHog((posthog) => posthog.capture(name, properties));
  };
  const progress = useLessonProgress(owner, server);
  const input = { done: progress?.done ?? {}, resumeAt: progress?.resumeAt ?? {} };
  const first = chosenPart(progress?.start, input);
  const parts = partsInOrder(first);
  const [active, setActive] = useState(0);
  const [picker, setPicker] = useState(false);
  const [goals, setGoals] = useState<readonly number[] | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const swiped = useRef(false);
  const link = (href: string) => mockLink(href, demo);

  useEffect(() => {
    const points = server?.plan?.points ?? readStore(owner).plan?.points;
    const timer = window.setTimeout(() => setGoals(points ? parsePlan(points) : null), 0);
    return () => window.clearTimeout(timer);
  }, [owner, server]);

  // First visit: the cards slide a little and come back, so the student sees there are more to swipe to.
  useEffect(() => {
    const el = strip.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (localStorage.getItem(NUDGE_KEY)) return;
      localStorage.setItem(NUDGE_KEY, "1");
    } catch {
      return;
    }
    const go = window.setTimeout(() => el.scrollTo({ left: 72, behavior: "smooth" }), 600);
    const back = window.setTimeout(() => el.scrollTo({ left: 0, behavior: "smooth" }), 1200);
    return () => {
      window.clearTimeout(go);
      window.clearTimeout(back);
    };
  }, []);

  const activeRef = useRef(0);
  const onScroll = () => {
    const el = strip.current;
    if (!el) return;
    const i = Math.max(0, Math.min(PLAN_PART_ORDER.length - 1, Math.round(el.scrollLeft / CARD_STEP)));
    if (i === activeRef.current) return;
    activeRef.current = i;
    setActive(i);
    if (!swiped.current) {
      swiped.current = true;
      growthEvent("day_plan_swiped", { to_part: parts[i] });
    }
  };

  const show = (i: number) => {
    strip.current?.scrollTo({ left: i * CARD_STEP, behavior: "smooth" });
    activeRef.current = i;
    setActive(i);
  };

  const part = parts[active] ?? first;
  const plan = partPlan(part, input);
  const doneDays = doneDaysTotal(input);
  const introDone = Boolean(progress?.done[INTRO_STEP]);

  return (
    <div className="grid grid-cols-1 gap-4" data-testid="day-plan" lang="uz">
      <style>{STYLES}</style>
      <div className="flex items-center justify-between gap-3">
        <div>
          <PageTitle>{COPY.pageTitle}</PageTitle>
          <p className="mt-0.5 text-label text-fg-muted" data-testid="day-plan-total">
            {COPY.total(doneDays, TOTAL_DAYS)}
          </p>
        </div>
        <button type="button" onClick={() => setPicker(true)} className="flex h-11 items-center gap-1.5 rounded-full bg-card px-4 text-label font-medium text-fg shadow-card" data-testid="day-plan-order">
          {COPY.order}
        </button>
      </div>

      {progress && !introDone && (
        <Link href={link(`/learn/${INTRO_STEP}`)} className="flex min-h-16 items-center gap-3 rounded-card bg-card p-4 shadow-card" data-testid="day-plan-intro">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
            <Icon name="book" size={18} />
          </span>
          <span className="flex-1">
            <span className="block text-body font-semibold text-fg">{COPY.introTitle}</span>
            <span className="block text-label text-fg-muted">{COPY.introLine}</span>
          </span>
          <Icon name="chevronRight" size={18} />
        </Link>
      )}

      <div style={{ marginInline: -16 }}>
        <div
          ref={strip}
          onScroll={onScroll}
          className="day-plan-strip flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 pl-4"
          style={{ scrollPaddingLeft: 16, paddingRight: "calc(100% - 316px)" }}
          data-testid="day-plan-cards"
        >
          {parts.map((p, i) => {
            const pp = partPlan(p, input);
            const goal = goals?.[PLAN_PARTS.findIndex((x) => x.part === p)];
            const on = i === active;
            return (
              <button
                key={p}
                type="button"
                onClick={() => show(i)}
                aria-pressed={on}
                aria-label={`${examPartLabel(p)}, ${PART_NAMES[p]}`}
                className={cx(
                  "day-plan-card flex h-44 shrink-0 flex-col justify-between rounded-card p-5 text-left",
                  CARD_TONE[p],
                  !on && "scale-[0.94] opacity-70",
                )}
                style={{ width: 300, scrollSnapAlign: "start", scrollSnapStop: "always" }}
                data-testid={`day-plan-card-${p.replace(".", "-")}`}
              >
                <span className="flex w-full items-start justify-between gap-2">
                  <span>
                    <span className="block text-label opacity-80">{PART_NAMES[p]}</span>
                    <span className="block text-heading font-bold tracking-[-0.02em]">{examPartLabel(p)}</span>
                  </span>
                  {p === RECOMMENDED && <span className="rounded-full px-2.5 py-1 text-caption font-semibold" style={{ background: "rgb(21 21 23 / 0.08)" }}>{COPY.recommended}</span>}
                </span>
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="text-body font-semibold">{goal !== undefined ? COPY.goal(goal) : COPY.daysDone(pp.doneDays, pp.days.length)}</span>
                  {goal !== undefined && <span className="text-label opacity-80">{COPY.daysDone(pp.doneDays, pp.days.length)}</span>}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-1 flex justify-center gap-1.5" aria-hidden="true">
          {parts.map((p, i) => (
            <span key={p} className={cx("day-plan-dot h-1.5 rounded-full", i === active ? "bg-fg" : "bg-selected")} style={{ width: i === active ? 18 : 6 }} />
          ))}
        </div>
      </div>

      <Card className="px-4 py-1.5" aria-label={`${examPartLabel(part)}: kunlar`} data-testid="day-plan-days">
        <ul>
          {plan.days.map((day, i) => (
            <DayRow key={day.n} day={day} last={i === plan.days.length - 1} href={link(day.href)} onStart={() => growthEvent("day_plan_start_tapped", { part: day.part, day: day.n, from: "darslar" })} />
          ))}
        </ul>
      </Card>

      {picker && (
        <PartPicker
          current={first}
          onClose={() => setPicker(false)}
          onSave={(p) => {
            setPicker(false);
            if (p !== first) {
              void saveStartPart(owner, p);
              growthEvent("day_plan_order_changed", { from_part: first, to_part: p });
            }
            strip.current?.scrollTo({ left: 0 });
            activeRef.current = 0;
            setActive(0);
          }}
        />
      )}
    </div>
  );
}

function DayRow({ day, last, href, onStart }: { day: DayView; last: boolean; href: string; onStart: () => void }) {
  const today = day.state === "today";
  const done = day.state === "done";
  const meta = [COPY.dayLabel(day.n), day.lessons.length > 1 && COPY.lessons(day.lessons.length), COPY.minutes(day.minutes)].filter(Boolean).join(" · ");
  const mark = (
    <span className={cx("flex size-8 shrink-0 items-center justify-center rounded-full text-label font-bold", done ? "bg-accent text-white" : today ? "bg-primary text-on-primary" : "bg-well text-fg-muted")}>
      {done ? <Icon name="check" size={16} /> : day.n}
    </span>
  );
  const text = (
    <span className="min-w-0 flex-1">
      <span className={cx("block text-body text-fg", today ? "font-bold" : "font-medium")}>{day.title}</span>
      <span className="block text-caption text-fg-muted">{meta}</span>
    </span>
  );
  return (
    <li className={cx("flex items-center gap-3 py-3", !last && "border-b border-line")} data-testid="day-plan-day" data-state={day.state}>
      {today ? (
        <>
          {mark}
          {text}
          <PillButton
            href={href}
            size="sm"
            onClick={onStart}
          >
            {day.started || day.doneLessons > 0 ? COPY.continue : COPY.start}
          </PillButton>
        </>
      ) : (
        <Link href={href} className="flex min-h-11 flex-1 items-center gap-3">
          {mark}
          {text}
          <Icon name="chevronRight" size={18} />
        </Link>
      )}
    </li>
  );
}

function PartPicker({ current, onClose, onSave }: { current: ExamPartId; onClose: () => void; onSave: (part: ExamPartId) => void }) {
  const [picked, setPicked] = useState(current);
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
      className="day-plan-sheet fixed inset-x-0 bottom-0 m-0 mx-auto w-full max-w-md bg-card p-0 text-fg"
      style={{ top: "auto", borderRadius: "28px 28px 0 0" }}
      data-testid="day-plan-picker"
    >
      <div className="grid gap-4 px-5 pb-6 pt-3">
        <span className="mx-auto h-1 rounded-full bg-selected" style={{ width: 40 }} aria-hidden="true" />
        <div>
          <h2 id={`${id}-title`} className="text-title font-bold">
            {COPY.pickerTitle}
          </h2>
          <p className="mt-1 text-body text-fg-muted">{COPY.pickerLine}</p>
        </div>
        <div role="radiogroup" aria-labelledby={`${id}-title`} className="grid gap-2">
          {PLAN_PART_ORDER.map((p) => {
            const on = p === picked;
            const days = partPlan(p, { done: {} }).days.length;
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked(p)}
                className={cx("flex min-h-16 items-center gap-3 rounded-tile px-4 py-3 text-left", on ? "bg-card ring-2 ring-fg" : "bg-shell")}
                data-testid={`day-plan-pick-${p.replace(".", "-")}`}
              >
                <span className={cx("flex size-6 shrink-0 items-center justify-center rounded-full border-2", on && "border-fg")} style={on ? undefined : { borderColor: "var(--color-selected)" }}>
                  {on && <span className="size-2.5 rounded-full bg-fg" />}
                </span>
                <span className="flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-body font-bold">{examPartLabel(p)}</span>
                    {p === RECOMMENDED && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-caption font-semibold text-accent-strong">{COPY.recommended}</span>}
                  </span>
                  <span className="block text-label text-fg-muted">{COPY.pickerWhy[p]}</span>
                </span>
                <span className="text-label text-fg-muted">{COPY.pickerDays(days)}</span>
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => onSave(picked)} className="h-12 rounded-full bg-primary text-body font-semibold text-on-primary hover:bg-primary-hover" data-testid="day-plan-save">
          {COPY.save}
        </button>
      </div>
    </dialog>
  );
}
