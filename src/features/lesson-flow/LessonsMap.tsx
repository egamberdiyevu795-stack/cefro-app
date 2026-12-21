"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { mergeProgress, parseProgress, type LessonProgress } from "@/domain/lessons/progress";
import { DemoLabel, Icon, ProgressBar, cx } from "@/components/ds";
import { PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP, mapStates, minutesLeft, timeLeftText, type MapState } from "@/content/lesson-flow/map";
import { mockLink } from "@/features/demo/demo-mode";
import { PROGRESS_EVENT, readStore, seedFromServer, setWordsOwner } from "./progress";
import type { StartPart } from "@/content/lesson-flow/speaking-intro";
import { TEACHER_REPORT_COPY } from "@/features/explain/teacher-report-copy";

/*
 * "Mening javoblarim" opens only on a tap, so its code (the Part 1.1 lesson pieces, the recorder and their content, about
 * 70 KB compressed) loads then, not with every page that shows the lessons card or map (dashboard, Darslar).
 */
const MyAnswersSheet = dynamic(() => import("./Part11Answers").then((m) => m.MyAnswersSheet), { ssr: false });

/** The shape `useProgressRaw` compares: finished lessons, when each unfinished one was left, and the chosen start part. */
function serialize(s: { done: Record<string, number>; resume: Record<string, { at?: number }>; start?: { part: StartPart } }): string {
  return JSON.stringify({ done: s.done, resume: Object.fromEntries(Object.entries(s.resume).map(([step, r]) => [step, r.at])), start: s.start?.part });
}

/**
 * This browser's progress as a string (stable between renders, so `useSyncExternalStore` only updates on a change).
 * Before the page is interactive (the server's render and the first one in the browser) it is the server's copy, so the
 * card or map is drawn at its real size from the first paint and does not grow and push the page down once the
 * browser's copy is read (that jump was most of the layout shift phones measured on Home and "Darslar").
 */
function useProgressRaw(owner: string, server?: LessonProgress): string {
  const serverRaw = serialize(server ?? { done: {}, resume: {} });
  return useSyncExternalStore(
    (on) => {
      window.addEventListener(PROGRESS_EVENT, on);
      window.addEventListener("storage", on);
      return () => {
        window.removeEventListener(PROGRESS_EVENT, on);
        window.removeEventListener("storage", on);
      };
    },
    // With the server's copy merged in, as `seedFromServer` is about to store it: no step back to an emptier map on a new device.
    () => {
      const local = readStore(owner);
      return serialize(server ? mergeProgress(parseProgress({ done: local.done, resume: local.resume, start: local.start }), server) : local);
    },
    () => serverRaw,
  );
}

export function useLessonProgress(
  owner: string,
  server?: LessonProgress,
): { done: Record<string, number>; started: Set<string>; resumeAt: Record<string, number>; start?: StartPart } | null {
  // The server's copy (it follows the student to any device) joins this browser's once the page is here.
  useEffect(() => {
    setWordsOwner(owner);
    seedFromServer(owner, server);
  }, [owner, server]);
  const raw = useProgressRaw(owner, server);
  if (!raw) return null;
  const v = JSON.parse(raw) as { done: Record<string, number>; resume: Record<string, number>; start?: StartPart };
  return { done: v.done, started: new Set(Object.keys(v.resume)), resumeAt: v.resume, start: v.start };
}

const STATE_TEXT: Record<MapState, string> = { done: "Tugallangan", current: "Hozirgi dars", next: "Navbatda" };

/**
 * "Darslar": Part 2 lessons 0–8 (or Part 1.2 lessons 0–6) as done / current / next. Finished lessons open again at any time; the current one opens
 * where it was left; the next ones are listed, in order, but open once the ones before them are done.
 */
export function LessonsMap({
  owner,
  demo,
  backHref,
  server,
  part = 2,
  oneDay = false,
  focus = null,
}: {
  owner: string;
  demo: boolean;
  backHref: string;
  server?: LessonProgress;
  part?: 2 | 3 | "1.1" | "1.2";
  oneDay?: boolean;
  /**
   * `?dars=<step>` from a result's lesson button (21 Dec, Umid): that lesson is highlighted, tagged and open now, even when
   * the lessons before it are not done: a student who already does what they teach goes straight to the one they need.
   */
  focus?: string | null;
}) {
  const progress = useLessonProgress(owner, server);
  const [answersOpen, setAnswersOpen] = useState(false);
  const title = `Part ${part}`;
  // Part 3's lesson 0 (the welcome) is left out for a 1-day plan and for a student already past it: any later Part 3 lesson done or started.
  const welcome = PART3_MAP[0].step;
  const returning = !!progress && PART3_MAP.slice(1).some((l) => progress.done[l.step] || progress.started.has(l.step));
  const MAP =
    part === 3 ? PART3_MAP.filter((l) => l.step !== welcome || (!oneDay && (!returning || !!progress?.done[welcome]))) : part === "1.2" ? PART12_MAP : part === "1.1" ? PART11_MAP : PART2_MAP;
  const states = mapStates(progress?.done ?? {}, MAP);
  const focused = focus && MAP.some((l) => l.step === focus) ? focus : null;
  useEffect(() => {
    if (focused) document.querySelector(`[data-step="${CSS.escape(focused)}"]`)?.scrollIntoView({ block: "center" });
  }, [focused]);
  const doneCount = states.filter((s) => s === "done").length;
  const timeLeft = progress ? timeLeftText(minutesLeft(progress.done, [MAP])) : null;
  const href = (step: string) => mockLink(`/learn/${step}`, demo);
  return (
    <div className="min-h-dvh bg-page font-ui text-fg" data-testid="lessons-map">
      <div className="mx-auto w-full max-w-xl px-4 pb-10">
        <header className="flex h-14 items-center gap-1 pt-2">
          <Link
            href={backHref}
            aria-label="Bosh sahifa"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-well hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Icon name="chevronLeft" size={22} />
          </Link>
          <h1 className="min-w-0 flex-1 text-title font-semibold tracking-[-0.01em]">{part === 3 ? "Part 3 darslari" : "Darslar"}</h1>
        </header>
        {demo && <DemoLabel variant="lesson" className="mb-3 bg-card" />}

        <section className="rounded-tile bg-card p-4 shadow-card">
          <p className="flex items-baseline justify-between text-body font-semibold">
            <span>{title}</span>
            <span className="text-label font-medium text-fg-muted tabular-nums" data-testid="map-count">
              {progress ? `${doneCount} / ${MAP.length} tugallandi` : " "}
            </span>
          </p>
          {timeLeft && (
            <p className="mt-0.5 text-caption text-fg-muted" data-testid="map-time-left">
              {timeLeft}
            </p>
          )}
          <ProgressBar value={doneCount / MAP.length} label={`${title} darslari`} className="mt-2" />
        </section>

        <ol className="mt-4 space-y-2" aria-label={`${title} darslari`}>
          {MAP.map((lesson, i) => {
            const isFocus = lesson.step === focused;
            // From a report (Umid, 21 Dec): the focused lesson is the "current" one; every other unfinished lesson is grey
            // (not needed now) but still opens on a tap, and none of them says "Navbatda": they are not next in line.
            const state: MapState = focused ? (isFocus ? "current" : states[i] === "done" ? "done" : "next") : states[i];
            const showButton = state === "current";
            const openGrey = Boolean(focused) && state === "next";
            const started = progress?.started.has(lesson.step) ?? false;
            const body = (
              <>
                <span
                  className={cx(
                    "flex size-9 shrink-0 items-center justify-center rounded-full text-label font-semibold",
                    state === "done" ? "bg-good text-fg" : state === "current" ? "bg-primary text-on-primary" : "bg-well text-fg-muted",
                  )}
                  aria-hidden="true"
                >
                  {state === "done" ? <Icon name="check" size={16} /> : lesson.label.split("-")[0]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-caption font-medium text-fg-muted">
                    {lesson.label}
                    {lesson.part && ` · ${lesson.part}`}
                    {lesson.minutes !== undefined && ` · ${lesson.minutes} daqiqa`}
                  </span>
                  <span className={cx("block truncate text-body font-semibold", state === "next" && "text-fg-muted")}>{lesson.title}</span>
                  {isFocus && (
                    <span className="mt-1 inline-flex rounded-full bg-accent-soft px-2 py-0.5 text-caption font-semibold text-accent" data-testid="map-focus-tag">
                      {TEACHER_REPORT_COPY.focusTag}
                    </span>
                  )}
                  {!openGrey && <span className="sr-only">. {STATE_TEXT[state]}</span>}
                </span>
                {showButton && (
                  <span className="inline-flex h-9 shrink-0 items-center rounded-full bg-primary px-4 text-label font-medium text-on-primary">{started ? "Davom etish" : "Boshlash"}</span>
                )}
                {state === "done" && (
                  <span className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-well px-3 text-label font-medium text-fg">
                    <Icon name="retry" size={14} /> Qayta ochish
                  </span>
                )}
                {state === "next" && !openGrey && <span className="shrink-0 text-caption text-fg-muted">Navbatda</span>}
              </>
            );
            const row = "flex min-h-16 items-center gap-3 rounded-tile px-3 py-2.5";
            return (
              <li key={lesson.step} data-step={lesson.step} data-state={state} data-focus={isFocus ? "1" : undefined}>
                {state === "next" && !openGrey ? (
                  <div className={cx(row, "bg-card/60")}>{body}</div>
                ) : openGrey ? (
                  <Link
                    href={href(lesson.step)}
                    className={cx(row, "bg-card/60 transition-colors hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent")}
                    data-testid={`map-${lesson.step}`}
                  >
                    {body}
                  </Link>
                ) : (
                  <Link
                    href={href(lesson.step)}
                    className={cx(
                      row,
                      "bg-card shadow-card transition-colors hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                      state === "current" && !focused && "ring-1 ring-fg",
                      isFocus && "ring-2 ring-accent",
                    )}
                    data-testid={`map-${lesson.step}`}
                  >
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>

        {part === "1.1" && (
          <button
            type="button"
            onClick={() => setAnswersOpen(true)}
            data-testid="map-my-answers"
            className="mt-4 flex min-h-11 w-full items-center justify-center rounded-full bg-card text-label font-medium shadow-card hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Mening javoblarim
          </button>
        )}
        {answersOpen && <MyAnswersSheet onClose={() => setAnswersOpen(false)} />}

        <Link
          href={href("intro")}
          className="mt-4 flex min-h-11 items-center justify-center gap-1.5 text-label font-medium text-fg-muted underline underline-offset-2 hover:text-fg"
        >
          <Icon name="info" size={14} /> CEFRO qanday o’rgatadi
        </Link>
      </div>
    </div>
  );
}
