"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Card, Icon, PillAction, PillButton, ProgressBar, cx } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import {
  LESSONS_OF_PART,
  getLessonFlow,
  type ChoiceOption,
  type ChunkKey,
  type IntroContext,
  type Item,
  type LessonContext,
  type LessonFlow,
  type Screen,
  type ShapeState,
  type StudentDetails,
  type Tracker,
} from "@/content/lesson-flow";
import { LessonShape, LivingBackground } from "./LessonShape";
import {
  Actions,
  AudioCard,
  Bubble,
  FlipView,
  FormView,
  FullAnswerSheet,
  CheatSheet,
  JoinView,
  PracticeView,
  PrepView,
  RoundsView,
  RulesView,
  SpeakView,
  TextCard,
  WarmUpView,
} from "./LessonWidgets";
import { getSaved, getServerSaved, subscribeSaved, updateSaved } from "./saved-store";
import { clock } from "./speech";
import { MUTE_KEY, playSound, type SoundName } from "./sounds";

/** The questions of a pinned card, passed from the server (the speaking tasks are not loaded in the browser). */
export type PinnedTasks = Record<string, { title: string; prompts: string[] }>;

const MUTE_EVENT = "cefro-lesson-mute";
const subscribeMute = (on: () => void) => {
  window.addEventListener(MUTE_EVENT, on);
  window.addEventListener("storage", on);
  return () => {
    window.removeEventListener(MUTE_EVENT, on);
    window.removeEventListener("storage", on);
  };
};
function readMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

const TRACKER = ["BOSHI", "O’RTASI", "OXIRI", "3-SAVOL"] as const;

/*
 * The lesson player. Lessons arrive as a chat: each line is a message bubble that appears one by one while the screen
 * scrolls to it. Top bar, progress, answer tracker, pinned card, shape, task cards and buttons stay as designed;
 * only the lesson sentences are bubbles. All state is in the browser; nothing is sent anywhere.
 */
export function LessonPlayer({
  step,
  intro,
  tasks,
  nextHref,
  exitHref,
  smallHref,
}: {
  /** The lesson's URL step; the lesson itself (it holds functions) is read in the browser, not sent from the server. */
  step: string;
  intro: IntroContext;
  tasks: PinnedTasks;
  nextHref: string;
  exitHref: string;
  smallHref?: string;
}) {
  const flow = getLessonFlow(step) as LessonFlow;
  const hydrated = useHydrated();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [mistakes, setMistakes] = useState<Record<string, number>>({});
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [times, setTimes] = useState<Record<string, number>>({});
  // What the student entered (details, chunks to review) is saved in this browser for every later lesson.
  const saved = useSyncExternalStore(subscribeSaved, getSaved, getServerSaved);
  const muted = useSyncExternalStore(subscribeMute, readMuted, () => false);
  const toggleMute = () => {
    try {
      window.localStorage.setItem(MUTE_KEY, muted ? "0" : "1");
    } catch {
      // Not remembered; the sound stays as it was.
    }
    window.dispatchEvent(new Event(MUTE_EVENT));
  };

  const ctx: LessonContext = useMemo(
    () => ({ intro, answers, mistakes, details: saved.details, review: saved.review, done, times }),
    [intro, answers, mistakes, saved.details, saved.review, done, times],
  );
  const screen = flow.screens[index];
  // Screens left out for this student (the 1-day plan practises fewer cards) are jumped over.
  const visible = useMemo(() => flow.screens.map((sc, i) => (sc.skip?.(ctx) ? -1 : i)).filter((i) => i >= 0), [flow, ctx]);
  const position = Math.max(0, visible.indexOf(index));
  const last = index === visible[visible.length - 1];
  const nextIndex = () => visible.find((i) => i > index) ?? index;
  // The tracker and timer follow the latest milestone screen reached.
  const tracker = useMemo(() => {
    let t: Tracker | undefined = flow.tracker;
    for (let i = 0; i <= index; i += 1) t = flow.screens[i].tracker ?? t;
    return t;
  }, [flow, index]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col font-ui text-fg" data-testid="lesson-player" data-step={flow.step}>
      <LivingBackground />
      <div className="relative mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col px-4">
        <TopBar flow={flow} tracker={tracker} muted={muted} onMute={toggleMute} exitHref={exitHref} progress={(position + 1) / visible.length} />
        <ScreenView
          // A new screen starts fresh: its own delivery, scroll and shape.
          key={screen.id}
          screen={screen}
          ctx={ctx}
          tasks={tasks}
          muted={muted}
          hydrated={hydrated}
          last={last}
          nextHref={nextHref}
          smallHref={smallHref}
          joinRuns={saved.joinRuns}
          onDetail={(id, value) => updateSaved((s0) => ({ ...s0, details: { ...s0.details, [id]: value } }))}
          onDone={(id) => setDone((d) => (d[id] ? d : { ...d, [id]: true }))}
          onTime={(id, seconds) => setTimes((t) => ({ ...t, [id]: seconds }))}
          onReview={(chunk, on) => updateSaved((s0) => ({ ...s0, review: { ...s0.review, [chunk]: on } }))}
          onJoinRun={() => updateSaved((s0) => ({ ...s0, joinRuns: s0.joinRuns + 1 }))}
          onAnswer={(id, option, wrong) => {
            setAnswers((a) => ({ ...a, [id]: option }));
            if (wrong) setMistakes((m) => ({ ...m, [id]: (m[id] ?? 0) + 1 }));
          }}
          onNext={() => setIndex(nextIndex())}
        />
      </div>
    </div>
  );
}

function TopBar({
  flow,
  tracker,
  muted,
  onMute,
  exitHref,
  progress,
}: {
  flow: LessonFlow;
  tracker: Tracker | undefined;
  muted: boolean;
  onMute: () => void;
  exitHref: string;
  progress: number;
}) {
  return (
    <header className="shrink-0 pt-2">
      <div className="flex h-12 items-center justify-between gap-2">
        <Link
          href={exitHref}
          aria-label="Yopish"
          className="inline-flex size-11 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-well hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Icon name="cross" size={20} />
        </Link>
        <div className="min-w-0 text-center">
          <p className="truncate text-body font-semibold">{flow.title ?? "CEFRO"}</p>
          {flow.number !== null && (
            <p className="text-caption text-fg-muted" aria-label={`${LESSONS_OF_PART} ta darsdan ${flow.number}-si`}>
              {flow.number} / {LESSONS_OF_PART}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onMute}
          aria-pressed={muted}
          aria-label={muted ? "Ovozni yoqish" : "Ovozni o’chirish"}
          data-testid="lesson-mute"
          className="inline-flex size-11 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-well hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Icon name={muted ? "soundOff" : "sound"} size={20} />
        </button>
      </div>
      <ProgressBar value={progress} label="Dars bosqichi" />
      {flow.number !== null && (
        // The answer tracker: empty until lesson 2 fills it.
        <ol aria-label="Javob qismlari" className="mt-2 grid grid-cols-4 gap-1.5" data-testid="answer-tracker">
          {TRACKER.map((name, i) => {
            const state = tracker?.states[i] ?? "todo";
            return (
              <li key={name} className="text-center" data-state={state}>
                <span className="block h-1 overflow-hidden rounded-full bg-well">
                  <span className={cx("block h-full rounded-full bg-accent transition-all", state === "done" ? "w-full" : state === "current" ? "w-1/2" : "w-0")} />
                </span>
                <span className={cx("mt-1 inline-flex items-center gap-0.5 text-caption tracking-wide", state === "todo" ? "font-medium text-fg-muted" : "font-semibold text-fg")}>
                  {state === "done" && <Icon name="check" size={12} />}
                  {name}
                  {state !== "todo" && <span className="sr-only">{state === "done" ? " — tayyor" : " — jarayonda"}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {tracker && (
        <div className="mt-2" data-testid="answer-timer">
          <div className="flex items-center justify-between text-caption text-fg-muted">
            <span>Javobingiz</span>
            <span>
              {clock(tracker.seconds)} / 2:00
            </span>
          </div>
          <ProgressBar value={tracker.seconds / 120} label="2 daqiqalik javobning tayyor qismi" className="mt-1" />
        </div>
      )}
    </header>
  );
}

function ScreenView({
  screen,
  ctx,
  tasks,
  muted,
  hydrated,
  last,
  nextHref,
  smallHref,
  joinRuns,
  onDetail,
  onDone,
  onTime,
  onReview,
  onJoinRun,
  onAnswer,
  onNext,
}: {
  screen: Screen;
  ctx: LessonContext;
  tasks: PinnedTasks;
  muted: boolean;
  hydrated: boolean;
  last: boolean;
  nextHref: string;
  smallHref?: string;
  joinRuns: number;
  onDetail: (id: keyof StudentDetails, value: string) => void;
  onDone: (id: string) => void;
  onTime: (id: string, seconds: number) => void;
  onReview: (chunk: ChunkKey, on: boolean) => void;
  onJoinRun: () => void;
  onAnswer: (id: string, option: string, wrong: boolean) => void;
  onNext: () => void;
}) {
  const [shown, setShown] = useState(0);
  const [fullOpen, setFullOpen] = useState(false);
  const [cheatOpen, setCheatOpen] = useState(false);
  const [extras, setExtras] = useState<Item[]>([]);
  const [solved, setSolved] = useState<Record<string, boolean>>({});
  const [wrongOptions, setWrongOptions] = useState<Record<string, string[]>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const [override, setOverride] = useState<ShapeState | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const manual = useRef(false);
  const reduce = useReducedMotion();

  const items = useMemo(() => [...screen.items(ctx), ...extras], [screen, ctx, extras]);

  // Lines arrive one by one; with "reduce motion" they are all there at once.
  const count = reduce ? items.length : shown;
  useEffect(() => {
    if (reduce || shown >= items.length) return;
    const prev = items[shown - 1];
    const delay = shown === 0 ? 350 : prev?.kind === "msg" ? 450 + Math.min(prev.text.length * 5, 800) : 500;
    const id = window.setTimeout(() => {
      setShown((n) => n + 1);
      playSound("tick", muted);
    }, delay);
    return () => window.clearTimeout(id);
  }, [shown, items, reduce, muted]);

  // Scroll to the newest line, unless the student scrolled by hand on this screen or prefers reduced motion.
  useEffect(() => {
    const el = scroller.current;
    if (!el || manual.current || reduce) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [count, reduce]);

  // Interactive pieces ask for the same scroll when they grow (a new round, a result).
  const scrollEnd = useCallback(() => {
    const el = scroller.current;
    if (!el || manual.current || reduce) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [reduce]);
  const sound = useCallback((name: SoundName) => playSound(name, muted), [muted]);
  const act: Actions = useMemo(
    () => ({ setDetail: onDetail, done: onDone, report: onTime, review: onReview, joinRun: onJoinRun, joinRuns, scroll: scrollEnd, sound, hydrated, reduce }),
    [onDetail, onDone, onTime, onReview, onJoinRun, joinRuns, scrollEnd, sound, hydrated, reduce],
  );

  useEffect(() => {
    if (screen.finish) playSound("milestone", muted);
    // Only when the finishing screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickChoice = useCallback(
    (item: Extract<Item, { kind: "choice" }>, option: ChoiceOption) => {
      if (item.advance) {
        setPicked(option.id);
        onAnswer(item.id, option.id, false);
        window.setTimeout(onNext, reduce ? 0 : 350);
        return;
      }
      if (option.correct) {
        playSound("correct", muted);
        setOverride("correct");
        setSolved((s) => ({ ...s, [item.id]: true }));
        setPicked(option.id);
        onAnswer(item.id, option.id, false);
        setExtras((e) => [...e, ...(option.right ?? []).map((text): Item => ({ kind: "msg", text, tone: "good" }))]);
      } else {
        playSound("mistake", muted);
        setOverride("mistake");
        setWrongOptions((w) => ({ ...w, [item.id]: [...(w[item.id] ?? []), option.id] }));
        onAnswer(item.id, option.id, true);
        setExtras((e) => [...e, ...(option.wrong ?? []).map((text, i, all): Item => ({ kind: "msg", text, tone: i < all.length - 1 ? "mistake" : undefined }))]);
      }
    },
    [muted, onAnswer, onNext, reduce],
  );

  const delivered = count >= items.length;
  const shape: ShapeState = override ?? screen.shape?.(ctx) ?? "calm";
  const pinned = screen.pinned ? tasks[screen.pinned.taskId] : undefined;
  const choice = items.find((i): i is Extract<Item, { kind: "choice" }> => i.kind === "choice");
  const blocked = !!choice && !!choice.retry && !solved[choice.id];
  const buttonLabel = screen.button?.(ctx);
  const ready = screen.ready ? screen.ready(ctx) : true;
  const showButton = !!buttonLabel && delivered && !blocked && ready;

  return (
    <>
      {pinned && screen.pinned && <PinnedCard task={pinned} pinned={screen.pinned} />}
      <div className="flex shrink-0 justify-center py-2" aria-live="polite">
        <LessonShape state={shape} size={pinned ? 56 : 80} big={!!screen.finish} />
      </div>
      <div
        ref={scroller}
        onWheel={() => (manual.current = true)}
        onTouchMove={() => (manual.current = true)}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pb-4"
        data-testid="lesson-chat"
      >
        {screen.title && <h1 className="text-title font-semibold tracking-[-0.01em]">{screen.title}</h1>}
        {items.slice(0, count).map((item, i) => (
          <ItemView
            key={i}
            item={item}
            ctx={ctx}
            picked={picked}
            wrong={item.kind === "choice" ? (wrongOptions[item.id] ?? []) : []}
            solved={item.kind === "choice" ? !!solved[item.id] : false}
            hydrated={hydrated}
            act={act}
            onPick={pickChoice}
          />
        ))}
        {!delivered && <Typing />}
      </div>
      {cheatOpen && <CheatSheet onClose={() => setCheatOpen(false)} />}
      {fullOpen && screen.fullAnswer && <FullAnswerSheet parts={screen.fullAnswer} details={ctx.details} onClose={() => setFullOpen(false)} />}
      {(showButton || (screen.finish && delivered && smallHref)) && (
        <footer className="shrink-0 space-y-2 pb-5 pt-2 text-center">
          {showButton &&
            (last ? (
              <PillButton href={nextHref} size="lg" className="w-full">
                {buttonLabel}
              </PillButton>
            ) : (
              <PillAction size="lg" className="w-full" onClick={onNext} disabled={!hydrated} testId="lesson-next">
                {buttonLabel}
              </PillAction>
            ))}
          {showButton && screen.fullAnswer && (
            <PillAction size="lg" variant="quiet" className="w-full" onClick={() => setFullOpen(true)} testId="lesson-full-answer">
              To’liq javobimni ko’rish
            </PillAction>
          )}
          {showButton && screen.cheatSheet && (
            <PillAction size="lg" variant="quiet" className="w-full" onClick={() => setCheatOpen(true)} testId="lesson-cheat-sheet">
              Shpargalka
            </PillAction>
          )}
          {screen.finish && smallHref && (
            <Link href={smallHref} className="inline-flex h-11 items-center px-3 text-label font-medium text-fg-muted underline underline-offset-2 hover:text-fg">
              Keyinroq davom etaman
            </Link>
          )}
        </footer>
      )}
    </>
  );
}

const REDUCE = "(prefers-reduced-motion: reduce)";
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (on) => {
      const q = window.matchMedia(REDUCE);
      q.addEventListener("change", on);
      return () => q.removeEventListener("change", on);
    },
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

function Typing() {
  return (
    <div className="lesson-pop inline-flex h-9 items-center gap-1 rounded-2xl rounded-bl-md bg-card px-4 shadow-card" aria-hidden="true">
      <span className="size-1.5 rounded-full bg-fg-subtle" />
      <span className="size-1.5 rounded-full bg-fg-subtle" />
      <span className="size-1.5 rounded-full bg-fg-subtle" />
    </div>
  );
}

function PinnedCard({ task, pinned }: { task: { title: string; prompts: string[] }; pinned: NonNullable<Screen["pinned"]> }) {
  return (
    <section aria-label={`Karta: ${task.title}`} data-testid="pinned-card" className="mt-2 shrink-0 rounded-tile bg-card px-3 py-2 shadow-card">
      <p className="text-caption font-medium text-fg-muted">{task.title}</p>
      <ol className="mt-1 space-y-0.5">
        {task.prompts.map((prompt, i) => {
          const mark = pinned.marks?.[i];
          const on = pinned.highlight === i + 1;
          return (
            <li key={prompt} className={cx("flex items-start gap-2 rounded-lg px-1.5 py-0.5 text-label", on ? "bg-well font-semibold" : "text-fg-muted")} data-highlight={on || undefined}>
              <span className="w-3 shrink-0">{i + 1}</span>
              <span className="min-w-0 flex-1">{prompt}</span>
              {mark && <Icon name={mark === "check" ? "check" : "cross"} size={14} className={cx("mt-0.5 shrink-0", mark === "cross" ? "text-mark" : "text-fg")} />}
              {mark && <span className="sr-only">{mark === "check" ? "javob bor" : "javob yo’q"}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ItemView({
  item,
  ctx,
  picked,
  wrong,
  solved,
  hydrated,
  act,
  onPick,
}: {
  item: Item;
  ctx: LessonContext;
  picked: string | null;
  wrong: string[];
  solved: boolean;
  hydrated: boolean;
  act: Actions;
  onPick: (item: Extract<Item, { kind: "choice" }>, option: ChoiceOption) => void;
}) {
  switch (item.kind) {
    case "msg":
      return <Bubble text={item.text} tone={item.tone} />;
    case "card":
      return (
        <Card className="lesson-pop max-w-[90%] !p-4 sm:!p-4">
          {item.title && <h2 className="mb-2 text-body font-semibold">{item.title}</h2>}
          <ul className="space-y-1.5">
            {item.lines.map((line) => (
              <li key={line.text} className="flex items-start gap-2 text-body">
                {line.mark && <Icon name={line.mark === "check" ? "check" : "cross"} size={16} className={cx("mt-0.5 shrink-0", line.mark === "cross" ? "text-mark" : "text-fg")} />}
                {line.mark && <span className="sr-only">{line.mark === "check" ? "To’g’ri:" : "Xato:"}</span>}
                <span>{line.text}</span>
              </li>
            ))}
          </ul>
        </Card>
      );
    case "audio":
      return item.sentences || item.listen ? <AudioCard item={item} /> : <PlainAudio item={item} />;
    case "text":
      return <TextCard item={item} />;
    case "form":
      return <FormView item={item} ctx={ctx} act={act} />;
    case "rounds":
      return <RoundsView item={item} ctx={ctx} act={act} />;
    case "join":
      return <JoinView item={item} act={act} />;
    case "flip":
      return <FlipView item={item} act={act} />;
    case "speak":
      return <SpeakView item={item} act={act} />;
    case "prep":
      return <PrepView item={item} act={act} />;
    case "practice":
      return <PracticeView item={item} act={act} />;
    case "rules":
      return <RulesView act={act} />;
    case "warmup":
      return <WarmUpView item={item} ctx={ctx} />;
    case "results":
      return <ResultTiles ctx={ctx} />;
    case "choice":
      return (
        <div className={cx("lesson-pop", item.layout === "row" ? "flex flex-wrap gap-2" : "space-y-2")} role="group" aria-label="Javob variantlari">
          {item.options.map((option) => {
            const faded = wrong.includes(option.id);
            const chosen = picked === option.id;
            const locked = !hydrated || faded || (item.retry ? solved : picked !== null);
            return (
              <button
                key={option.id}
                type="button"
                disabled={locked}
                aria-pressed={chosen}
                lang={option.english ? "en" : undefined}
                data-testid={`option-${item.id}-${option.id}`}
                onClick={() => onPick(item, option)}
                className={cx(
                  "rounded-tile border px-4 py-3 text-left text-lead font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  item.layout === "row" ? "h-11 rounded-full py-0" : "w-full",
                  chosen ? "border-fg bg-good" : "border-line bg-card hover:bg-well",
                  faded && "opacity-40",
                  "disabled:cursor-not-allowed",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      );
  }
}

function ResultTiles({ ctx }: { ctx: LessonContext }) {
  const { results, weakest } = ctx.intro;
  return (
    <ul className="lesson-pop grid max-w-[90%] grid-cols-4 gap-2" data-testid="part-results" aria-label="Part natijalari">
      {results.map((r) => {
        const weak = r.part === weakest;
        return (
          <li
            key={r.part}
            data-weak={weak || undefined}
            className={cx("rounded-tile px-2 py-2.5 text-center shadow-card", weak ? "bg-primary text-on-primary" : "bg-card")}
          >
            <p className={cx("text-caption", weak ? "text-on-primary" : "text-fg-muted")}>Part {r.part}</p>
            <p className="text-title font-semibold">{r.level}</p>
          </li>
        );
      })}
    </ul>
  );
}

/** The slice-1 audio card: the English text only. */
function PlainAudio({ item }: { item: Extract<Item, { kind: "audio" }> }) {
  return (
    <Card className="lesson-pop max-w-[90%] !p-4 sm:!p-4" data-testid="audio-card">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-well text-fg-muted">
          <Icon name="quote" size={16} />
        </span>
        <p className="text-label font-medium text-fg-muted">{item.speaker ?? "Javob"}</p>
      </div>
      <p lang="en" className="mt-2 text-body italic">
        {item.text}
      </p>
    </Card>
  );
}
