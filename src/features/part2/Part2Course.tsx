"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, PillAction, cx } from "@/components/ds";
import { CARDS, buildAnswer } from "@/domain/part2/answer";
import { ChunkLesson, CHUNKS, FullAnswer } from "./ChunkLesson";
import { logLesson } from "./log";
import { Lesson0, Lesson1, Lesson5, Lesson6, Lesson7, Lesson8, RoadmapTable } from "./OtherLessons";
import { LessonStatsProvider, useLessonStats } from "./stats-context";
import { emptyProgress, loadProgress, saveProgress, type Progress } from "./storage";
import { LESSONS, type LessonCtx, type LessonDef, type TaskInfo } from "./types";

/**
 * Part 2 teaching mode: lessons 0–8 (plan "Part 2 lessons"). One lesson on screen; a tracker and a 2-minute timer bar
 * on every lesson screen; the whole answer one tap away. Progress and the student's details stay in this browser.
 * Peeks, retries and timings per round (and per lesson) are logged to the analytics events.
 */
export function Part2Course({ tasks, initialLesson = "0" }: { tasks: Record<string, TaskInfo>; initialLesson?: LessonDef["id"] }) {
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [loaded, setLoaded] = useState(false);
  const [current, setCurrent] = useState<LessonDef["id"]>(initialLesson);
  const [plan, setPlan] = useState<"short" | "full">("full");
  const [showAnswer, setShowAnswer] = useState(false);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    // The browser's saved progress can only be read after mount (the page is rendered on the server first).
    /* eslint-disable react-hooks/set-state-in-effect */
    const p = loadProgress();
    setProgress(p);
    setLoaded(true);
    // Returning students skip the welcome.
    if (initialLesson === "0" && p.done["0"]) {
      const next = LESSONS.find((l) => !p.done[l.id]);
      if (next) setCurrent(next.id);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [initialLesson]);

  const update = useCallback((fn: (p: Progress) => Progress) => {
    setProgress((p) => {
      const n = fn(p);
      saveProgress(n);
      return n;
    });
  }, []);

  const open = (id: LessonDef["id"]) => {
    setCurrent(id);
    setShowAnswer(false);
    window.scrollTo?.({ top: 0 });
  };

  const learned = useMemo(() => {
    const l: ("START" | "MIDDLE" | "END")[] = [];
    if (progress.done["2"]) l.push("START");
    if (progress.done["3a"] && progress.done["3b"]) l.push("MIDDLE");
    if (progress.done["4"]) l.push("END");
    return l;
  }, [progress.done]);

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 lg:mx-0" data-testid="part2-course">
      <header className="space-y-1">
        <h1 className="text-title font-medium tracking-[-0.01em] text-fg">Part 2 lessons</h1>
        <p className="text-label text-fg-muted">About 35 minutes in total. You can spread them over days.</p>
      </header>

      <nav aria-label="Lessons" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {LESSONS.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => open(l.id)}
            aria-current={current === l.id ? "step" : undefined}
            aria-label={`Lesson ${l.id}: ${l.title}${progress.done[l.id] ? " (done)" : ""}`}
            className={cx(
              "min-h-11 min-w-11 shrink-0 rounded-full px-3 text-body font-medium focus-visible:outline-2 focus-visible:outline-accent",
              current === l.id ? "bg-primary text-on-primary" : progress.done[l.id] ? "bg-success-soft text-fg" : "bg-well text-fg",
            )}
          >
            {l.id}
          </button>
        ))}
      </nav>

      <div className="flex flex-wrap gap-2">
        <PillAction variant="quiet" onClick={() => setShowAnswer((s) => !s)}>{showAnswer ? "Hide my whole answer" : "My whole answer"}</PillAction>
        <PillAction variant="quiet" onClick={() => setShowTable((s) => !s)}>{showTable ? "Hide the lessons table" : "All lessons"}</PillAction>
      </div>
      {showTable && <RoadmapTable />}
      {showAnswer && (
        <Card aria-label="Your whole answer" data-testid="whole-answer">
          <FullAnswer answer={buildAnswer(CARDS[0], CARDS[0].set, progress.details)} />
        </Card>
      )}

      {loaded && (
        <LessonStatsProvider key={current}>
          <LessonHost lessonId={current} progress={progress} update={update} tasks={tasks} plan={plan} setPlan={setPlan} open={open} learned={learned} />
        </LessonStatsProvider>
      )}
    </div>
  );
}

function LessonHost({
  lessonId,
  progress,
  update,
  tasks,
  plan,
  setPlan,
  open,
  learned,
}: {
  lessonId: LessonDef["id"];
  progress: Progress;
  update: (fn: (p: Progress) => Progress) => void;
  tasks: Record<string, TaskInfo>;
  plan: "short" | "full";
  setPlan: (p: "short" | "full") => void;
  open: (id: LessonDef["id"]) => void;
  learned: ("START" | "MIDDLE" | "END")[];
}) {
  const stats = useLessonStats();
  const index = LESSONS.findIndex((l) => l.id === lessonId);

  const finish = useCallback(() => {
    logLesson(stats.snapshot(lessonId), CARDS[0].taskId);
    update((p) => ({ ...p, done: { ...p.done, [lessonId]: true } }));
    const next = LESSONS[index + 1];
    if (next) open(next.id);
  }, [stats, lessonId, update, index, open]);

  const ctx: LessonCtx = {
    tasks,
    progress,
    plan,
    setPlan,
    setDetail: (key, value) => update((p) => ({ ...p, details: { ...p.details, [key]: value } })),
    addClean: (chunk) => update((p) => ({ ...p, clean: { ...p.clean, [chunk]: (p.clean[chunk] ?? 0) + 1 } })),
    markPractised: (taskId) => update((p) => ({ ...p, practised: { ...p.practised, [taskId]: true } })),
    finish,
  };

  switch (lessonId) {
    case "0":
      return <Lesson0 ctx={ctx} skip={() => { update((p) => ({ ...p, done: { ...p.done, "0": true } })); open("1"); }} />;
    case "1":
      return <Lesson1 ctx={ctx} />;
    case "2":
    case "3a":
    case "3b":
    case "4":
      return <ChunkLesson key={lessonId} spec={CHUNKS[lessonId]} ctx={ctx} learned={learned.filter((l) => l !== CHUNKS[lessonId].stage)} />;
    case "5":
      return <Lesson5 ctx={ctx} />;
    case "6":
      return <Lesson6 ctx={ctx} />;
    case "7":
      return <Lesson7 ctx={ctx} />;
    case "8":
      return <Lesson8 ctx={ctx} />;
  }
}
