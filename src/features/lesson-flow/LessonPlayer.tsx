"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Card, DemoLabel, Icon, PillAction, PillButton, ProgressBar, cx } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import {
  AZIZ,
  LESSONS_OF_PART,
  getLessonFlow,
  type ChoiceOption,
  type IntroContext,
  type Item,
  type LessonContext,
  type LessonFlow,
  type Screen,
} from "@/content/lesson-flow";
import { formatClock } from "@/domain/part2/answer";
import { manyPeeks, START_TOPIC, type StartDetails } from "@/domain/part2/start-details";
import type { RoundStats } from "@/domain/part2/round-log";
import { logLesson, logRound } from "@/features/part2/log";
import { DetailsForm, StartCard, StartRound } from "./LessonStart";
import { MUTE_KEY, playSound } from "./sounds";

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

/** Saves lesson 2's data (details, review mark). Never throws: a failed save must not stop the student. */
async function saveToServer(body: { details: StartDetails } | { review: boolean }): Promise<void> {
  try {
    await fetch("/api/account/part2-start", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    // Not saved this time; the student goes on.
  }
}

const TRACKER = ["BOSHI", "O’RTASI", "OXIRI", "3-SAVOL"] as const;

/*
 * The lesson player. Lessons arrive as a chat: each line is a message bubble that appears one by one while the screen
 * scrolls to it. Top bar, progress, answer tracker, pinned card, task cards and buttons are the app's own design language;
 * only the lesson sentences are bubbles. All state is in the browser; nothing is sent anywhere.
 */
export function LessonPlayer({
  step,
  intro,
  tasks,
  nextHref,
  exitHref,
  smallHref,
  recordIntro = false,
  recordDetails = false,
  initialDetails,
  demo = false,
}: {
  /** The lesson's URL step; the lesson itself (it holds functions) is read in the browser, not sent from the server. */
  step: string;
  intro: IntroContext;
  tasks: PinnedTasks;
  nextHref: string;
  exitHref: string;
  smallHref?: string;
  /** Real mode, intro only: finishing it is stored for the student, so the intro is not shown again. */
  recordIntro?: boolean;
  /** Real mode, lesson 2: the student's details (and the extra-review mark) are saved for later lessons. */
  recordDetails?: boolean;
  /** The details saved earlier (lesson 2.4 opens with them filled in). */
  initialDetails?: StartDetails;
  /** Mock mode: the demo label is shown on every screen (nothing here is saved or logged). */
  demo?: boolean;
}) {
  const flow = getLessonFlow(step) as LessonFlow;
  const hydrated = useHydrated();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [mistakes, setMistakes] = useState<Record<string, number>>({});
  const [details, setDetails] = useState<StartDetails>(initialDetails ?? {});
  const [roundPeeks, setRoundPeeks] = useState<LessonContext["roundPeeks"]>({});
  // Totals of the lesson for the "lesson done" log; the clock starts when the lesson appears.
  const totals = useRef({ peeks: 0, retries: 0, rounds: 0, openedAt: 0 });
  useEffect(() => {
    totals.current.openedAt = performance.now();
  }, []);
  const muted = useSyncExternalStore(subscribeMute, readMuted, () => false);
  const toggleMute = () => {
    try {
      window.localStorage.setItem(MUTE_KEY, muted ? "0" : "1");
    } catch {
      // Not remembered; the sound stays as it was.
    }
    window.dispatchEvent(new Event(MUTE_EVENT));
  };

  const ctx: LessonContext = useMemo(() => ({ intro, details, roundPeeks, answers, mistakes }), [intro, details, roundPeeks, answers, mistakes]);
  const screens = flow.screens;

  /** A round passed: counted into the lesson totals and sent to the log (never in demo mode). */
  const onRoundDone = (stats: RoundStats) => {
    totals.current.peeks += stats.peeks;
    totals.current.retries += stats.retries;
    totals.current.rounds += 1;
    const peeks = { ...roundPeeks, [stats.round]: stats.peeks };
    setRoundPeeks(peeks);
    if (demo) return;
    logRound(stats);
    // After round 3: many peeks over rounds 2–3 mark the START for extra review (a warm-up in the next lesson).
    if (stats.round === 3) void saveToServer({ review: manyPeeks((peeks[2] ?? 0) + stats.peeks) });
  };
  const onLessonDone = () => {
    if (demo || totals.current.rounds === 0) return;
    const t = totals.current;
    logLesson({ lesson: String(flow.number), ms: performance.now() - t.openedAt, peeks: t.peeks, retries: t.retries, rounds: t.rounds }, "b2-part2-happy-day");
  };
  const screen = screens[index];
  const last = index === screens.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-page font-ui text-fg" data-testid="lesson-player" data-step={flow.step}>
      <div className="relative mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col px-4">
        <TopBar flow={flow} screen={screen} muted={muted} onMute={toggleMute} exitHref={exitHref} progress={(index + 1) / screens.length} />
        {demo && <DemoLabel variant="changes" className="mt-2 self-start bg-card" />}
        <ScreenView
          // A new screen starts fresh: its own delivery and its own scroll, from its first message.
          key={screen.id}
          screen={screen}
          ctx={ctx}
          tasks={tasks}
          muted={muted}
          hydrated={hydrated}
          last={last}
          nextHref={nextHref}
          smallHref={smallHref}
          recordIntro={recordIntro}
          recordDetails={recordDetails}
          demo={demo}
          onDetails={(patch) => setDetails((d) => ({ ...d, ...patch }))}
          onRoundDone={onRoundDone}
          onLessonDone={onLessonDone}
          onAnswer={(id, option, wrong) => {
            setAnswers((a) => ({ ...a, [id]: option }));
            if (wrong) setMistakes((m) => ({ ...m, [id]: (m[id] ?? 0) + 1 }));
          }}
          onNext={() => setIndex((i) => Math.min(i + 1, screens.length - 1))}
        />
      </div>
    </div>
  );
}

function TopBar({ flow, screen, muted, onMute, exitHref, progress }: { flow: LessonFlow; screen: Screen; muted: boolean; onMute: () => void; exitHref: string; progress: number }) {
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
        // The answer tracker: BOSHI is "in progress" while lesson 2 builds it, ✓ at the milestone; the rest fill in later lessons.
        <ol aria-label="Javob qismlari" className="mt-2 grid grid-cols-4 gap-1.5" data-testid="answer-tracker">
          {TRACKER.map((name, i) => {
            const state = i === 0 ? screen.boshi : undefined;
            return (
              <li key={name} className="text-center" data-state={state ?? "empty"}>
                <span className="block h-1 overflow-hidden rounded-full bg-well">
                  {state && <span className={cx("block h-full rounded-full bg-accent", state === "progress" ? "w-1/2" : "w-full")} />}
                </span>
                <span className="mt-1 flex items-center justify-center gap-0.5 text-caption font-medium tracking-wide text-fg-muted">
                  {state === "done" && <Icon name="check" size={12} className="text-fg" />}
                  {name}
                  {state === "done" && <span className="sr-only">tayyor</span>}
                  {state === "progress" && <span className="sr-only">jarayonda</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {screen.timer !== undefined && (
        // The 2-minute timer bar (from lesson 2): the START is ~15 s of the 2:00.
        <div className="mt-2 flex items-center gap-2" data-testid="timer-bar">
          <ProgressBar value={screen.timer / 120} label="2 daqiqalik vaqt" className="flex-1" />
          <span className="text-caption tabular-nums text-fg-muted">
            {formatClock(screen.timer)} / 2:00
          </span>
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
  recordIntro,
  recordDetails,
  demo,
  onDetails,
  onRoundDone,
  onLessonDone,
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
  recordIntro: boolean;
  recordDetails: boolean;
  demo: boolean;
  onDetails: (patch: StartDetails) => void;
  onRoundDone: (stats: RoundStats) => void;
  onLessonDone: () => void;
  onAnswer: (id: string, option: string, wrong: boolean) => void;
  onNext: () => void;
}) {
  const [shown, setShown] = useState(0);
  const [extras, setExtras] = useState<Item[]>([]);
  const [solved, setSolved] = useState<Record<string, boolean>>({});
  const [wrongOptions, setWrongOptions] = useState<Record<string, string[]>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const manual = useRef(false);
  const reduce = useReducedMotion();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const finishIntro = async () => {
    setLeaving(true);
    try {
      await fetch("/api/account/lesson-intro", { method: "PUT" });
    } catch {
      // Not stored: the intro may show once more, but the student still goes on.
    }
    router.push(nextHref);
  };

  // Lesson 2.4: leaving the screen saves the student's details for every later lesson (never in demo mode).
  const goNext = async () => {
    if (screen.saveDetails && recordDetails && !demo) {
      setLeaving(true);
      await saveToServer({ details: ctx.details });
    }
    onNext();
  };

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

  // A screen opens at its first message: nothing sits above it, under the top bar.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    if (screen.finish) {
      playSound("milestone", muted);
      onLessonDone();
    }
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
        setSolved((s) => ({ ...s, [item.id]: true }));
        setPicked(option.id);
        onAnswer(item.id, option.id, false);
        setExtras((e) => [...e, ...(option.right ?? []).map((text): Item => ({ kind: "msg", text, tone: "good" }))]);
      } else {
        playSound("mistake", muted);
        setWrongOptions((w) => ({ ...w, [item.id]: [...(w[item.id] ?? []), option.id] }));
        onAnswer(item.id, option.id, true);
        setExtras((e) => [...e, ...(option.wrong ?? []).map((text, i, all): Item => ({ kind: "msg", text, tone: i < all.length - 1 ? "mistake" : undefined }))]);
      }
    },
    [muted, onAnswer, onNext, reduce],
  );

  const roundPassed = useCallback(
    (item: Extract<Item, { kind: "round" }>, stats: RoundStats) => {
      playSound("correct", muted);
      setSolved((s) => ({ ...s, [item.id]: true }));
      onRoundDone(stats);
      setExtras((e) => [...e, ...(item.afterPass ?? []).map((text): Item => ({ kind: "msg", text }))]);
      if (item.advance) window.setTimeout(onNext, reduce ? 0 : 900);
    },
    [muted, onNext, onRoundDone, reduce],
  );

  const delivered = count >= items.length;
  const pinned = screen.pinned ? tasks[screen.pinned.taskId] : undefined;
  const choice = items.find((i): i is Extract<Item, { kind: "choice" }> => i.kind === "choice");
  const round = items.find((i): i is Extract<Item, { kind: "round" }> => i.kind === "round");
  const blocked = (!!choice && !!choice.retry && !solved[choice.id]) || (!!round && !solved[round.id]);
  const buttonLabel = screen.button?.(ctx);
  const showButton = !!buttonLabel && delivered && !blocked;
  const notReady = screen.ready ? !screen.ready(ctx) : false;

  return (
    <>
      {pinned && screen.pinned && <PinnedCard task={pinned} pinned={screen.pinned} />}
      <div
        ref={scroller}
        onWheel={() => (manual.current = true)}
        onTouchMove={() => (manual.current = true)}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain py-3"
        data-testid="lesson-chat"
      >
        {screen.title && <h1 className="text-title font-semibold tracking-[-0.01em]">{screen.title}</h1>}
        {items.slice(0, count).map((item, i) => (
          <ItemView
            key={i}
            item={item}
            ctx={ctx}
            onDetails={onDetails}
            onRoundPassed={roundPassed}
            picked={picked}
            wrong={item.kind === "choice" ? (wrongOptions[item.id] ?? []) : []}
            solved={item.kind === "choice" ? !!solved[item.id] : false}
            hydrated={hydrated}
            onPick={pickChoice}
          />
        ))}
        {!delivered && <Typing />}
      </div>
      {(showButton || (screen.finish && delivered && smallHref)) && (
        <footer className="shrink-0 space-y-2 pb-5 pt-2 text-center">
          {showButton &&
            (last && recordIntro ? (
              <PillAction size="lg" className="w-full" onClick={finishIntro} disabled={!hydrated || leaving} testId="lesson-next">
                {buttonLabel}
              </PillAction>
            ) : last ? (
              <PillButton href={nextHref} size="lg" className="w-full">
                {buttonLabel}
              </PillButton>
            ) : (
              <PillAction size="lg" className="w-full" onClick={goNext} disabled={!hydrated || notReady || leaving} testId="lesson-next">
                {buttonLabel}
              </PillAction>
            ))}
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

/** A message's `**bold**` parts (the lesson titles in the roadmap) as <strong>; everything else is plain text. */
function withBold(text: string): React.ReactNode {
  return text.split("**").map((part, i) => (i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part));
}

function ItemView({
  item,
  ctx,
  onDetails,
  onRoundPassed,
  picked,
  wrong,
  solved,
  hydrated,
  onPick,
}: {
  item: Item;
  ctx: LessonContext;
  onDetails: (patch: StartDetails) => void;
  onRoundPassed: (item: Extract<Item, { kind: "round" }>, stats: RoundStats) => void;
  picked: string | null;
  wrong: string[];
  solved: boolean;
  hydrated: boolean;
  onPick: (item: Extract<Item, { kind: "choice" }>, option: ChoiceOption) => void;
}) {
  switch (item.kind) {
    case "msg":
      return (
        <div
          data-testid="lesson-msg"
          data-tone={item.tone}
          className={cx(
            "lesson-pop flex max-w-[90%] items-start gap-2 rounded-2xl rounded-bl-md bg-card px-4 py-2.5 shadow-card",
            // A mistake: the amber only as a thin line beside it, never a fill.
            item.tone === "mistake" && "border-l-2 border-mark",
          )}
        >
          {item.tone && <Icon name={item.tone === "good" ? "check" : "alert"} size={16} className={cx("mt-0.5 shrink-0", item.tone === "mistake" ? "text-mark" : "text-fg")} />}
          {item.tone && <span className="sr-only">{item.tone === "good" ? "To’g’ri:" : "Xato:"}</span>}
          <p className="min-w-0 whitespace-pre-line text-lead">{withBold(item.text)}</p>
        </div>
      );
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
      return (
        <Card className="lesson-pop max-w-[90%] !p-4 sm:!p-4" data-testid="audio-card">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-full bg-well text-fg-muted">
              <Icon name="quote" size={16} />
            </span>
            <p className="text-label font-medium text-fg-muted">
              {item.speaker ?? "Javob"}
              {item.seconds !== undefined && ` · 0:${String(item.seconds).padStart(2, "0")}`}
            </p>
          </div>
          <p lang="en" className="mt-2 text-body italic">
            {item.text}
          </p>
        </Card>
      );
    case "start":
      return <StartCard mode={item.mode} topic={START_TOPIC} details={item.mode === "example" ? AZIZ : ctx.details} />;
    case "details-form":
      return <DetailsForm details={ctx.details} onChange={onDetails} />;
    case "round":
      return (
        <StartRound
          round={item.round}
          topic={START_TOPIC}
          details={ctx.details}
          card="b2-part2-happy-day"
          priorPeeks={(ctx.roundPeeks[1] ?? 0) + (ctx.roundPeeks[2] ?? 0)}
          onPassed={(stats) => onRoundPassed(item, stats)}
        />
      );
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
                  // Right answer: the soft green fill. A pick that only moves on: a grey well. A wrong pick: faded, with the thin amber line.
                  chosen && item.retry ? "border-line bg-good" : chosen ? "border-fg bg-well" : faded ? "border-mark bg-card" : "border-line bg-card hover:bg-well",
                  faded && "opacity-50",
                  "disabled:cursor-not-allowed",
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  {option.label}
                  {chosen && item.retry && <Icon name="check" size={16} className="shrink-0" />}
                </span>
              </button>
            );
          })}
        </div>
      );
  }
}
