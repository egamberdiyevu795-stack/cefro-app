"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Card, Icon, PillAction, ProgressBar, Segmented, cx } from "@/components/ds";
import { COMPARE_COPY, COPY } from "@/content/lesson-flow/part3-b2-copy";
import { getPart3Card } from "@/content/lesson-flow/part3-cards";
import { FLIP_EXAMPLE } from "@/content/lesson-flow/part3-lesson-4";
import { REASON_CHIPS } from "@/content/lesson-flow/part3-shared";
import type { AnswerMapState, Part3BuildStep, Part3Mode, Part3SayPoint } from "@/content/lesson-flow/types";
import { formatClock } from "@/domain/part2/answer";
import { heardPhrase } from "@/domain/part2/speech-match";
import {
  checkAnswer,
  checkConclusion,
  checkPoint,
  decodePrep,
  decodeTake,
  encodePrep,
  encodeTake,
  hintsFor,
  isRepeated,
  otherSide,
  reasonCount,
  type AnswerChecks,
  type Lesson4Take,
} from "@/domain/part3/answer-check";
import { useSpeechCheck } from "@/features/part2/speech";
import { useAudioRecorder, type RecorderErrorKind } from "@/features/speaking-practice/hooks/useAudioRecorder";
import { HelpNotice, micMessage } from "./LessonHelp";
import { AnswerMap, MiniChips, SkeletonCard, TaskCard } from "./Part3Pieces";
import { SELF_CHECK_COPY } from "@/content/lesson-flow/placeholder-copy";
import { useHydrated } from "@/components/ds/useHydrated";
import { shuffleFor, studentSeed } from "./shuffle";
import { ResultMark, SelfCheckCard, SelfCheckConfirm, SelfCheckIntro } from "./SelfCheck";

/*
 * Part 3 lessons 3 and 4: the tapping and speaking pieces (B2). Everything here is free: the browser's own speech check
 * (or the student's ticks where there is none), no AI, nothing sent, recordings thrown away on leaving. Every piece
 * reports with `onDone(result, final)`: `final` marks the first time the piece is complete (the lesson plays its sound and may move on).
 */

export type Done = (result: string, final?: boolean) => void;

/** What lesson 4's screens hand to each other inside the browser (never stored): arriving from the preparation, and the last take. */
export const p3Memory: { fromPrep: boolean; text: string; url: string | null } = { fromPrep: false, text: "", url: null };

/* ───────────────────────── small pieces ───────────────────────── */

/** A chat line (the lesson's own bubble look). */
function Bubble({ children, tone, testId }: { children: React.ReactNode; tone?: "good" | "mistake"; testId?: string }) {
  return (
    <div
      data-testid={testId ?? "lesson-msg"}
      data-tone={tone}
      className={cx("lesson-pop flex max-w-[90%] items-start gap-2 rounded-2xl rounded-bl-md bg-card px-4 py-2.5 shadow-card", tone === "mistake" && "border-l-2 border-mark")}
    >
      {tone && <Icon name={tone === "good" ? "check" : "alert"} size={16} className={cx("mt-0.5 shrink-0", tone === "mistake" ? "text-mark" : "text-fg")} />}
      {tone && <span className="sr-only">{tone === "good" ? "To’g’ri:" : "Xato:"}</span>}
      <p className="min-w-0 text-lead">{children}</p>
    </div>
  );
}

/** The amber/green marker of a check row: ✓ or ! with its words. */
function Row({ ok, children, testId }: { ok: boolean; children: React.ReactNode; testId?: string }) {
  return (
    <li data-testid={testId} data-ok={ok ? "yes" : "no"} className={cx("flex items-start gap-2 text-body", !ok && "text-fg-muted")}>
      <ResultMark ok={ok} className="mt-1" />
      <span>
        <span className="sr-only">{ok ? "Bor: " : "Yo’q: "}</span>
        {children}
      </span>
    </li>
  );
}

const Tick = ({ id, checked, onChange, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) => (
  <li>
    <label className="flex min-h-11 items-start gap-3 py-1 text-body">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" checked={checked} onChange={(e) => onChange(e.target.checked)} data-testid={`tick-${id}`} />
      <span className="min-w-0">
        {children}
        {SELF_CHECK_COPY.example[id] && <span className="mt-0.5 block text-label text-fg-muted">{SELF_CHECK_COPY.example[id]}</span>}
      </span>
    </label>
  </li>
);

const stripMarker = (text: string) => text.replace(/^! /, "");

/** The 5 ready reasons as chips (lesson 3.1 and "Yordam" in 3.3). */
export function ReasonChips() {
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5" data-testid="p3-reason-chips">
      {REASON_CHIPS.map((chip) => (
        <li key={chip.word} className="rounded-full bg-well px-3 py-1 text-label">
          <span className="font-medium">{chip.word}</span> <span lang="en" className="text-fg-muted">({chip.hint})</span>
        </li>
      ))}
    </ul>
  );
}

export function ReasonsCard({ example }: { example: string }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p3-reasons">
      <h2 className="text-body font-semibold">Tayyor sabablar</h2>
      <ReasonChips />
      <p className="mt-3 text-body" lang="en">{example}</p>
    </Card>
  );
}

/* ───────────────────────── lesson 3.2: build it by tapping ───────────────────────── */

type Line = { text: string; tone?: "good" | "mistake" };

/** Step 1 (the full sentence), then step 2 (a reason) once step 1 is right. A wrong option fades with its amber line. */
export function BuildView({ id, steps, onDone }: { id: string; steps: [Part3BuildStep, Part3BuildStep]; onDone: Done }) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [faded, setFaded] = useState<[string[], string[]]>([[], []]);
  const [picked, setPicked] = useState<[number | null, number | null]>([null, null]);
  const [lines, setLines] = useState<[Line[], Line[]]>([[], []]);
  const hydrated = useHydrated();

  const pick = (s: 0 | 1, i: number) => {
    const option = steps[s].options[i];
    if (picked[s] !== null || faded[s].includes(String(i))) return;
    if (option.correct) {
      setPicked((p) => (s === 0 ? [i, p[1]] : [p[0], i]));
      setLines((l) => (s === 0 ? [[...l[0], ...(option.note ? [{ text: option.note, tone: "good" as const }] : [])], l[1]] : [l[0], [...l[1], ...(option.note ? [{ text: option.note, tone: "good" as const }] : [])]]));
      if (s === 0) setStep(1);
      else {
        setStep(2);
        onDone("done", true);
      }
    } else {
      setFaded((f) => (s === 0 ? [[...f[0], String(i)], f[1]] : [f[0], [...f[1], String(i)]]));
      const add: Line[] = [{ text: option.note ?? "", tone: "mistake" }, { text: COPY.tryAgain }];
      setLines((l) => (s === 0 ? [[...l[0], ...add], l[1]] : [l[0], [...l[1], ...add]]));
    }
  };

  const options = (s: 0 | 1) => (
    <div className="lesson-pop space-y-2" role="group" aria-label="Javob variantlari">
      {/* Rule 2: shuffled per student; `i` stays the option's own index. */}
      {(hydrated ? shuffleFor(studentSeed(), `${id}-${s}`, steps[s].options.map((_, k) => k)) : steps[s].options.map((_, k) => k)).map((i) => {
        const option = steps[s].options[i];
        const isFaded = faded[s].includes(String(i));
        const chosen = picked[s] === i;
        return (
          <button
            key={i}
            type="button"
            disabled={isFaded || picked[s] !== null}
            aria-pressed={chosen}
            lang="en"
            data-testid={`option-${id}-s${s + 1}-${i}`}
            onClick={() => pick(s, i)}
            className={cx(
              "w-full rounded-tile border px-4 py-3 text-left text-lead font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              chosen ? "border-accent bg-accent-soft" : isFaded ? "border-mark bg-card opacity-50" : "border-line bg-card hover:bg-well",
              "disabled:cursor-not-allowed",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="min-w-0">
                {option.label}
                {/* P3-U4: the gloss sits under the answer, apart from it, so it does not read as part of the sentence. */}
                {option.chip && <span lang="uz" data-testid="p3-option-gloss" className="mt-1 block text-caption font-normal text-fg-muted">{option.chip}</span>}
              </span>
              {chosen && <Icon name="check" size={16} className="shrink-0" />}
            </span>
          </button>
        );
      })}
    </div>
  );
  const say = (list: Line[]) => list.map((l, i) => <Bubble key={i} tone={l.tone}>{l.text}</Bubble>);

  return (
    <div className="space-y-3" data-testid={`p3-build-${id}`} data-step={step}>
      <Bubble>{steps[0].prompt}</Bubble>
      {options(0)}
      {say(lines[0])}
      {step >= 1 && (
        <>
          <Bubble>{steps[1].prompt}</Bubble>
          {options(1)}
          {say(lines[1])}
        </>
      )}
    </div>
  );
}

/* ───────────────────────── recording + speech check ───────────────────────── */

interface Take {
  seconds: number;
  /** What the browser heard, or null where there is no speech check (the student ticks instead). */
  text: string | null;
}

/**
 * One take: the microphone recording gives the time (works on every phone), the browser's speech check gives the words
 * where there is one. The clock starts only when the student taps (or, in lesson 4, when the preparation ends). `reset` throws
 * the take away (the restart button on every speaking step).
 */
function useTake(maxSeconds: number, onFinish: (take: Take) => void) {
  const recorder = useAudioRecorder();
  const speech = useSpeechCheck();
  const [phase, setPhase] = useState<"idle" | "recording" | "done">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [live, setLive] = useState("");
  const [micProblem, setMicProblem] = useState<RecorderErrorKind | null>(null);
  const startedAt = useRef(0);
  const stopRequested = useRef(false);
  const finalised = useRef(false);
  const heard = useRef<string | null>(null);
  const recorded = useRef<{ seconds: number; blob: Blob | null } | null>(null);
  const finish = useRef(onFinish);
  useEffect(() => {
    finish.current = onFinish;
  });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- why the microphone did not open (the recorder clears its own error on discard)
    if (recorder.error) setMicProblem(recorder.error);
  }, [recorder.error]);
  useEffect(() => {
    if (phase !== "recording") return;
    const id = window.setInterval(() => setElapsed((performance.now() - startedAt.current) / 1000), 250);
    return () => window.clearInterval(id);
  }, [phase]);

  const finalise = useCallback(() => {
    if (finalised.current || !recorded.current) return;
    finalised.current = true;
    const { seconds, blob } = recorded.current;
    const text = speech.supported && heard.current?.trim() ? heard.current.trim() : null;
    if (p3Memory.url) URL.revokeObjectURL(p3Memory.url);
    p3Memory.url = blob ? URL.createObjectURL(blob) : null;
    p3Memory.text = text ?? "";
    setPhase("done");
    finish.current({ seconds, text });
  }, [speech.supported]);

  const stop = useCallback(async () => {
    if (stopRequested.current) return;
    stopRequested.current = true;
    const rec = await recorder.stop();
    recorded.current = { seconds: rec ? rec.durationMs / 1000 : (performance.now() - startedAt.current) / 1000, blob: rec?.blob ?? null };
    recorder.discard();
    recorder.releaseStream();
    if (speech.supported && heard.current === null) {
      speech.stop();
      // Some browsers never report the end: do not wait for ever.
      window.setTimeout(finalise, 1500);
    } else finalise();
  }, [recorder, speech, finalise]);

  // A safety stop, so a forgotten recording does not run on.
  useEffect(() => {
    if (phase === "recording" && elapsed >= maxSeconds) void stop();
  }, [phase, elapsed, maxSeconds, stop]);

  const begin = useCallback(async () => {
    stopRequested.current = false;
    finalised.current = false;
    heard.current = null;
    recorded.current = null;
    setElapsed(0);
    setLive("");
    setMicProblem(null);
    const ok = await recorder.requestMicrophone();
    if (ok) recorder.start();
    if (speech.supported) {
      speech.start(
        (text) => {
          heard.current = text;
          if (stopRequested.current) finalise();
        },
        (text) => setLive(text),
      );
    }
    startedAt.current = performance.now();
    setPhase("recording");
  }, [recorder, speech, finalise]);

  /** Throws the take away and goes back to the start (also mid-recording). */
  const reset = useCallback(async () => {
    finalised.current = true;
    stopRequested.current = true;
    speech.stop();
    if (phase === "recording") await recorder.stop();
    recorder.discard();
    recorder.releaseStream();
    if (p3Memory.url) URL.revokeObjectURL(p3Memory.url);
    p3Memory.url = null;
    p3Memory.text = "";
    setElapsed(0);
    setLive("");
    setMicProblem(null);
    setPhase("idle");
  }, [phase, recorder, speech]);

  return { phase, elapsed, live, micProblem, speech, begin, stop, reset };
}

function MicNotice({ problem }: { problem: RecorderErrorKind | null }) {
  return problem ? (
    <HelpNotice className="mt-3 max-w-none" testId="mic-help">
      {micMessage(problem)}
    </HelpNotice>
  ) : null;
}

/* ───────────────────────── lesson 3.3: say each point as a sentence ───────────────────────── */

type Verdict = { full: boolean; reason: boolean; onlyPoint: boolean };

export function SayView({ cardId, points, onDone }: { cardId: string; points: Part3SayPoint[]; onDone: Done }) {
  const [index, setIndex] = useState(0);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [needTicks, setNeedTicks] = useState(false);
  const [ticked, setTicked] = useState({ full: false, reason: false });
  const [help, setHelp] = useState(false);
  const goodRef = useRef<Record<number, boolean>>({});
  const reported = useRef(false);
  const current = points[index];

  const record = (v: Verdict) => {
    setVerdict(v);
    setNeedTicks(false);
    goodRef.current[index] = v.full && v.reason;
    const said = Object.keys(goodRef.current).length;
    if (said === points.length) {
      onDone(`g${Object.values(goodRef.current).filter(Boolean).length}`, !reported.current);
      reported.current = true;
    }
  };
  const take = useTake(30, (t) => {
    if (t.text !== null) record(checkPoint(t.text, current.point));
    else setNeedTicks(true);
  });

  const next = () => {
    setVerdict(null);
    setNeedTicks(false);
    setTicked({ full: false, reason: false });
    setHelp(false);
    void take.reset();
    setIndex((i) => i + 1);
  };
  const retry = () => {
    setVerdict(null);
    setNeedTicks(false);
    setTicked({ full: false, reason: false });
    void take.reset();
  };
  const last = index === points.length - 1;
  const ok = verdict ? verdict.full && verdict.reason : false;

  return (
    <div className="space-y-3" data-testid="p3-say" data-index={index} data-phase={take.phase}>
      <p className="text-label font-semibold text-fg-muted" data-testid="p3-say-header">{COPY.sayHeader(index + 1)}</p>
      <TaskCard key={index} cardId={cardId} highlight={current.point} />
      {!verdict && !needTicks && (
        <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4">
          <div className="flex items-center justify-between text-label text-fg-muted">
            <span>{take.phase === "recording" ? "Yozilmoqda…" : "Tayyor bo’lsangiz, boshlang"}</span>
            <span className="tabular-nums" data-testid="p3-say-clock">{formatClock(Math.floor(take.elapsed))}</span>
          </div>
          <div className="mt-3 space-y-2">
            {take.phase === "idle" ? (
              <PillAction size="lg" icon="mic" className="w-full" onClick={() => void take.begin()} testId="p3-say-start">
                {COPY.say}
              </PillAction>
            ) : (
              <PillAction size="lg" icon="stop" className="w-full" onClick={() => void take.stop()} testId="p3-say-stop">
                To’xtatish
              </PillAction>
            )}
            {take.phase === "recording" ? (
              <PillAction size="md" variant="light" icon="retry" className="w-full" onClick={() => void take.reset()} testId="p3-say-restart">
                {COPY.retry}
              </PillAction>
            ) : (
              <PillAction size="md" variant="light" className="w-full" onClick={() => setHelp((h) => !h)} testId="p3-say-help">
                {COPY.help}
              </PillAction>
            )}
          </div>
          {help && <ReasonChips />}
          <MicNotice problem={take.micProblem} />
        </Card>
      )}
      {needTicks && (
        <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p3-say-selfcheck">
          <SelfCheckIntro />
          <ul className="space-y-1">
            <Tick id="full" checked={ticked.full} onChange={(v) => setTicked((t) => ({ ...t, full: v }))}>{COPY.selfFull}</Tick>
            <Tick id="reason" checked={ticked.reason} onChange={(v) => setTicked((t) => ({ ...t, reason: v }))}>{COPY.selfReason}</Tick>
          </ul>
          <SelfCheckConfirm testId="p3-say-confirm" onClick={() => record({ full: ticked.full, reason: ticked.reason, onlyPoint: false })} />
        </Card>
      )}
      {verdict && (
        <>
          <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p3-say-result" data-ok={ok ? "yes" : "no"}>
            <ul className="space-y-1">
              <Row ok={verdict.full} testId="p3-say-row-full">{COPY.fullSentence}</Row>
              <Row ok={verdict.reason} testId="p3-say-row-reason">{COPY.reason}</Row>
            </ul>
          </Card>
          {ok && <Bubble tone="good">{COPY.sayOk}</Bubble>}
          {!ok && verdict.onlyPoint && <Bubble tone="mistake">{stripMarker(COPY.onlyPoint)}</Bubble>}
          {!ok && !verdict.reason && !verdict.onlyPoint && <Bubble tone="mistake">{stripMarker(COPY.noReason)}</Bubble>}
          <div className="flex flex-wrap gap-2">
            {ok && !last && (
              <PillAction size="lg" className="w-full" onClick={next} testId="p3-say-next">
                Davom etish
              </PillAction>
            )}
            {!ok && (
              <>
                <PillAction variant="light" icon="retry" onClick={retry} testId="p3-say-retry">
                  {COPY.retry}
                </PillAction>
                {!last && (
                  <PillAction variant="quiet" onClick={next} testId="p3-say-skip">
                    Davom etish
                  </PillAction>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* ───────────────────────── lesson 4: the skeleton sheet ───────────────────────── */

/** The full skeleton in a bottom sheet: closes on tap or after 5 seconds. */
export function SkeletonSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const id = window.setTimeout(onClose, 5000);
    return () => window.clearTimeout(id);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end bg-fg/20" onClick={onClose} role="dialog" aria-label={COPY.skeletonPeek} data-testid="p3-skeleton-sheet">
      <div className="mx-auto max-h-[80vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-page p-4">
        <SkeletonCard parts={["KIRISH", "TARAFDOR", "QARSHI", "XULOSA"]} fill="gaps" />
      </div>
    </div>
  );
}

/* ───────────────────────── lesson 4.2: the preparation minute ───────────────────────── */

const PREP_SECONDS = 60;
const toggle = (list: number[], i: number): number[] => (list.includes(i) ? list.filter((x) => x !== i) : list.length < 2 ? [...list, i].sort() : list);

/**
 * The one preparation minute of lesson 4: it opens paused at 1:00 and starts only when the student taps. The card's points tap to
 * mark a choice (2 FOR, 2 AGAINST), a switch marks the concluding side. "Gapirishni boshlash" can come before the minute ends; at 0:00
 * speaking starts by itself, as in the exam.
 */
const LESSON4_MODE: Part3Mode = { help: "none", ticks: true, banners: true };

export function PrepMinute({ cardId, mode = LESSON4_MODE, onDone }: { cardId: string; mode?: Part3Mode; onDone: Done }) {
  const card = getPart3Card(cardId);
  const [started, setStarted] = useState(false);
  const [left, setLeft] = useState(PREP_SECONDS);
  const [forPicks, setForPicks] = useState<number[]>([]);
  const [againstPicks, setAgainstPicks] = useState<number[]>([]);
  const [side, setSide] = useState<"advantages" | "disadvantages">("advantages");
  const [sheet, setSheet] = useState(false);
  const [help, setHelp] = useState(false);
  const closeSheet = useCallback(() => setSheet(false), [setSheet]);
  const finished = useRef(false);
  const latest = useRef({ forPicks, againstPicks, side });
  useEffect(() => {
    latest.current = { forPicks, againstPicks, side };
  });

  const go = useCallback(
    (auto: boolean) => {
      if (finished.current) return;
      finished.current = true;
      p3Memory.fromPrep = true;
      const l = latest.current;
      onDone(encodePrep({ side: l.side, forPicks: l.forPicks, againstPicks: l.againstPicks, auto }), true);
    },
    [onDone],
  );
  useEffect(() => {
    if (!started || left === 0) return;
    const id = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(id);
  }, [started, left]);
  useEffect(() => {
    if (started && left === 0) go(true);
  }, [started, left, go]);

  const point = (text: string, i: number, picks: number[], set: (p: number[]) => void) => {
    const on = picks.includes(i);
    return (
      <li key={text}>
        <button
          type="button"
          disabled={!started || !mode.ticks}
          aria-pressed={mode.ticks ? on : undefined}
          data-testid={`p3-prep-point-${text.replace(/\s+/g, "-")}`}
          onClick={() => set(toggle(picks, i))}
          className={cx("w-full rounded-lg px-1.5 py-0.5 text-left text-body", on ? "bg-good font-semibold" : "hover:bg-well", "disabled:cursor-default disabled:hover:bg-transparent")}
          lang="en"
        >
          {on && <Icon name="check" size={12} className="mr-1 inline" />}
          {text}
        </button>
        {mode.help === "always" && <MiniChips />}
      </li>
    );
  };

  return (
    <div className="space-y-3" data-testid="p3-prep" data-started={started || undefined}>
      <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4">
        <div className="flex items-center justify-between text-label text-fg-muted">
          <span>Tayyorlanish</span>
          <span className="tabular-nums" data-testid="prep-clock">
            {left === 0 ? "Vaqt tugadi" : formatClock(left)}
          </span>
        </div>
        <ProgressBar value={(PREP_SECONDS - left) / PREP_SECONDS} label="Tayyorlanish vaqti" className="mt-2" />
        {!started ? (
          <PillAction size="lg" icon="clock" className="mt-3 w-full" onClick={() => setStarted(true)} testId="prep-start">
            {COPY.prepStart}
          </PillAction>
        ) : (
          mode.ticks && (
            <p className="mt-3 text-label font-semibold text-fg-muted" data-testid="p3-prep-count">
              {COPY.prepCount(forPicks.length, againstPicks.length)}
            </p>
          )
        )}
      </Card>
      {!started ? (
        <TaskCard cardId={cardId} tapWords reasons={mode.help === "always"} />
      ) : (
        <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p3-prep-card">
          <p className="text-body font-semibold" lang="en">{card.statement}</p>
          <div className="mt-2 grid grid-cols-1 gap-3 min-[340px]:grid-cols-2">
            <div className="min-w-0">
              <p className="text-caption font-semibold tracking-wide text-fg-muted">FOR</p>
              <ul className="mt-0.5 space-y-0.5">{card.forPoints.map((t, i) => point(t, i, forPicks, setForPicks))}</ul>
            </div>
            <div className="min-w-0">
              <p className="text-caption font-semibold tracking-wide text-fg-muted">AGAINST</p>
              <ul className="mt-0.5 space-y-0.5">{card.againstPoints.map((t, i) => point(t, i, againstPicks, setAgainstPicks))}</ul>
            </div>
          </div>
          {mode.ticks && (
            <div className="mt-3">
              <Segmented
                name="p3-side"
                value={side}
                onChange={setSide}
                options={[
                  { value: "advantages", label: COPY.advantages },
                  { value: "disadvantages", label: COPY.disadvantages },
                ]}
              />
            </div>
          )}
        </Card>
      )}
      {started && left > 0 && (
        <div className="space-y-2">
          <PillAction size="lg" icon="mic" className="w-full" onClick={() => go(false)} testId="p3-prep-go">
            {COPY.speakStart}
          </PillAction>
          <PillAction size="md" variant="light" icon="eyeOff" className="w-full" onClick={() => setSheet(true)} testId="p3-peek">
            {COPY.skeletonPeek}
          </PillAction>
          {mode.help === "tap" && (
            <PillAction size="md" variant="light" className="w-full" onClick={() => setHelp((h) => !h)} testId="p3-help">
              {COPY.help}
            </PillAction>
          )}
          {help && (
            <Card className="!p-4 sm:!p-4">
              <ReasonChips />
            </Card>
          )}
        </div>
      )}
      {sheet && <SkeletonSheet onClose={closeSheet} />}
    </div>
  );
}

/* ───────────────────────── lesson 4.3: the 2-minute answer ───────────────────────── */

/** The answer map's parts from the clock: KIRISH to 0:15, TARAFDOR to 1:00, QARSHI to 1:45, then XULOSA. */
export function mapAt(elapsed: number): AnswerMapState {
  const stage = elapsed < 15 ? 0 : elapsed < 60 ? 1 : elapsed < 105 ? 2 : 3;
  const state = (i: number) => (i < stage ? "done" : i === stage ? "progress" : undefined);
  return { parts: [state(0), state(1), state(2), state(3)], seconds: Math.min(120, Math.floor(elapsed)) };
}

const cardText = (cardId: string): string => {
  const c = getPart3Card(cardId);
  return [c.statement, ...c.forPoints, ...c.againstPoints].join(" ");
};

export function AnswerView({ cardId, prep, mode = LESSON4_MODE, onDone }: { cardId: string; prep: string | undefined; mode?: Part3Mode; onDone: Done }) {
  const [peeks, setPeeks] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [help, setHelp] = useState(false);
  const closeSheet = useCallback(() => setSheet(false), [setSheet]);
  const peeksRef = useRef(0);
  const card = getPart3Card(cardId);
  const chosen = decodePrep(prep);
  const take = useTake(150, (t) => {
    const text = t.text;
    const checks = text !== null ? checkAnswer(text, cardText(cardId)) : { both: false, reasons: false, conclusion: false, own: false };
    onDone(encodeTake({ seconds: t.seconds, peeks: peeksRef.current, heard: text !== null, checks, repeated: text !== null && isRepeated(text, cardText(cardId)), ...(text !== null && { reasonCount: reasonCount(text) }) }), true);
  });

  // Arriving from the preparation (the student tapped, or the minute ran out) speaking starts by itself; anywhere else it waits for a tap.
  const { begin, phase } = take;
  useEffect(() => {
    if (phase !== "idle" || !p3Memory.fromPrep) return;
    const id = window.setTimeout(() => {
      if (!p3Memory.fromPrep) return;
      p3Memory.fromPrep = false;
      void begin();
    }, 0);
    return () => window.clearTimeout(id);
  }, [phase, begin]);

  const peek = () => {
    peeksRef.current += 1;
    setPeeks(peeksRef.current);
    setSheet(true);
  };
  const recording = take.phase === "recording";
  const sawOtherHand = heardPhrase(take.live, "on the other hand");
  const banner = !mode.banners ? null : take.elapsed >= 105 ? COPY.banner2 : take.elapsed >= 60 && !sawOtherHand ? COPY.banner1 : null;

  return (
    <div className="space-y-3" data-testid="p3-answer" data-phase={take.phase} data-peeks={peeks}>
      <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4">
        <AnswerMap map={mapAt(recording ? take.elapsed : 0)} />
        {chosen && (chosen.forPicks.length > 0 || chosen.againstPicks.length > 0) && (
          <p className="mt-2 text-caption text-fg-muted" lang="en" data-testid="p3-chosen">
            {[...chosen.forPicks.map((i) => card.forPoints[i]), ...chosen.againstPicks.map((i) => card.againstPoints[i])].join(" · ")}
          </p>
        )}
        {banner && (
          <p role="status" data-testid="p3-banner" className="mt-3 flex items-start gap-2 rounded-tile border-l-2 border-mark bg-well px-3 py-2 text-label">
            <Icon name="clock" size={16} className="mt-0.5 shrink-0" />
            <span lang="en">{banner}</span>
          </p>
        )}
        <div className="mt-3 space-y-2">
          {take.phase === "idle" ? (
            <PillAction size="lg" icon="mic" className="w-full" onClick={() => void take.begin()} testId="p3-answer-start">
              {COPY.say}
            </PillAction>
          ) : (
            <PillAction size="lg" icon="stop" className="w-full" onClick={() => void take.stop()} disabled={!recording} testId="p3-answer-stop">
              {COPY.finished}
            </PillAction>
          )}
          {recording && (
            <>
              <PillAction size="md" variant="light" icon="eyeOff" className="w-full" onClick={peek} testId="p3-peek">
                {COPY.skeletonPeek}
              </PillAction>
              {mode.help === "tap" && (
                <PillAction size="md" variant="light" className="w-full" onClick={() => setHelp((h) => !h)} testId="p3-help">
                  {COPY.help}
                </PillAction>
              )}
              <PillAction size="md" variant="light" icon="retry" className="w-full" onClick={() => void take.reset()} testId="p3-answer-restart">
                {COPY.retry}
              </PillAction>
            </>
          )}
          {recording && help && <ReasonChips />}
        </div>
        <MicNotice problem={take.micProblem} />
      </Card>
      {sheet && <SkeletonSheet onClose={closeSheet} />}
    </div>
  );
}

/* ───────────────────────── lesson 4.4: the result ───────────────────────── */

function Hint({ id }: { id: keyof typeof COPY.hints }) {
  const [open, setOpen] = useState(false);
  const hint = COPY.hints[id];
  return (
    <li className="rounded-tile bg-card shadow-card" data-testid={`p3-hint-${id}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-2 text-left text-body font-semibold">
        {hint.title}
        <Icon name="chevronDown" size={18} className={cx("shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && <p className="px-4 pb-3 text-body" data-testid={`p3-hint-body-${id}`}>{hint.body}</p>}
    </li>
  );
}

/**
 * The free checks of the whole answer. Where the browser heard it, the four rows are ✓ or !; where it could not, the student
 * ticks the same rows. Every change is reported (not final: the screen's own button is already there).
 */
export function ResultView({ answer, onChange }: { answer: string | undefined; onChange: Done }) {
  const taken = decodeTake(answer);
  const [ticks, setTicks] = useState(taken?.checks ?? { both: false, reasons: false, conclusion: false, own: false });
  const [listening, setListening] = useState(false);
  const take: Lesson4Take | null = taken && { ...taken, checks: taken.heard ? taken.checks : ticks };
  const encoded = take ? encodeTake(take) : null;
  useEffect(() => {
    if (encoded) onChange(encoded, false);
    // onChange is a new function on every render of the lesson; the encoded take is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encoded]);
  if (!take) return null;

  const rows: Array<[keyof AnswerChecks, string]> = [
    ["both", COPY.checkBoth],
    ["reasons", COPY.checkReasons],
    ["conclusion", COPY.checkConclusion],
    ["own", COPY.checkOwn],
  ];
  const hints = hintsFor(take);
  return (
    <div className="space-y-3" data-testid="p3-result" data-heard={take.heard ? "yes" : "no"}>
      <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4">
        <ul className="space-y-1">
          {take.heard
            ? rows.map(([key, label]) => <Row key={key} ok={take.checks[key]} testId={`p3-check-${key}`}>{label}</Row>)
            : rows.map(([key, label]) => (
                <Tick key={key} id={key} checked={ticks[key]} onChange={(v) => setTicks((t) => ({ ...t, [key]: v }))}>
                  {label}
                </Tick>
              ))}
        </ul>
        <p className="mt-3 flex items-center gap-2 text-label text-fg-muted" data-testid="p3-time">
          <Icon name="clock" size={16} />
          <span className="whitespace-nowrap tabular-nums" data-testid="p3-time-text">{COPY.time(formatClock(Math.round(take.seconds)))}</span>
          {take.peeks > 0 && <span> · {COPY.peeked(take.peeks)}</span>}
        </p>
      </Card>
      {hints.length > 0 && (
        <ul className="space-y-2" data-testid="p3-hints">
          {hints.map((h) => (
            <Hint key={h} id={h} />
          ))}
        </ul>
      )}
      {p3Memory.url && (
        <div>
          <PillAction size="md" variant="light" icon="sound" onClick={() => setListening((l) => !l)} testId="p3-listen">
            {COPY.listen}
          </PillAction>
          {listening && <audio controls src={p3Memory.url} className="mt-2 w-full" data-testid="practice-playback" />}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── lesson 6.3: the final test next to lesson 4 ───────────────────────── */

/**
 * The final test's result: a table of the checks, lesson 4's take beside the final one (only the final column where lesson 4
 * was skipped or is not stored on this device). Where nothing was heard the final column is the student's own ticks.
 */
export function CompareView({ answer, lesson4, onChange }: { answer: string | undefined; lesson4: string | undefined; onChange: Done }) {
  const taken = decodeTake(answer);
  const before = decodeTake(lesson4);
  const [ticks, setTicks] = useState(taken?.checks ?? { both: false, reasons: false, conclusion: false, own: false });
  const [listening, setListening] = useState(false);
  // Nothing was heard: the student marks what they did first (the shared self-check card); the table then shows ticks.
  const [confirmed, setConfirmed] = useState(false);
  const take: Lesson4Take | null = taken && { ...taken, checks: taken.heard ? taken.checks : ticks };
  const encoded = take ? encodeTake(take) : null;
  const marking = !!taken && !taken.heard && !confirmed;
  useEffect(() => {
    if (encoded && !marking) onChange(encoded, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encoded, marking]);
  if (!take) return null;

  const mark = (ok: boolean) => (
    <span className={cx("inline-flex items-center gap-1", !ok && "text-fg-muted")} data-ok={ok ? "yes" : "no"}>
      <ResultMark ok={ok} />
      <span className="sr-only">{ok ? "Bor" : "Yo’q"}</span>
    </span>
  );
  const rows: Array<[keyof AnswerChecks, string]> = [
    ["both", COPY.checkBoth],
    ["conclusion", COPY.checkConclusion],
    ["own", COPY.checkOwn],
  ];
  const count = (t: Lesson4Take) => (t.heard && t.reasonCount !== undefined ? String(t.reasonCount) : mark(t.checks.reasons));
  const hints = hintsFor(take);
  const th = "px-2 py-1 text-left text-label font-semibold text-fg-muted";
  const td = "px-2 py-2 text-body";
  if (marking) {
    const items: Array<[keyof AnswerChecks, string]> = [["both", COPY.checkBoth], ["reasons", COPY.checkReasons], ...rows.slice(1)];
    return (
      <div className="space-y-3" data-testid="p3-compare" data-heard="no" data-has-lesson4={before ? "yes" : "no"}>
        <SelfCheckCard
          testId="p3-compare-selfcheck"
          confirmTestId="p3-compare-confirm"
          onConfirm={() => setConfirmed(true)}
          items={items.map(([key, label]) => ({ id: key, label, checked: ticks[key], onChange: (v: boolean) => setTicks((t) => ({ ...t, [key]: v })), testId: `tick-${key}`, example: key }))}
        />
      </div>
    );
  }
  return (
    <div className="space-y-3" data-testid="p3-compare" data-heard={take.heard ? "yes" : "no"} data-has-lesson4={before ? "yes" : "no"}>
      <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4">
        <table className="w-full">
          <thead>
            <tr>
              <th className={th} />
              {before && <th className={th}>{COMPARE_COPY.lesson4}</th>}
              <th className={th}>{COMPARE_COPY.final}</th>
            </tr>
          </thead>
          <tbody>
            <tr data-testid="p3-cmp-both">
              <td className={td}>{COPY.checkBoth}</td>
              {before && <td className={td}>{mark(before.checks.both)}</td>}
              <td className={td}>{mark(take.checks.both)}</td>
            </tr>
            <tr data-testid="p3-cmp-reasons">
              <td className={td}>{COMPARE_COPY.checkReasonsCount}</td>
              {before && <td className={td}>{count(before)}</td>}
              <td className={td}>{count(take)}</td>
            </tr>
            {rows.slice(1).map(([key, label]) => (
              <tr key={key} data-testid={`p3-cmp-${key}`}>
                <td className={td}>{label}</td>
                {before && <td className={td}>{mark(before.checks[key])}</td>}
                <td className={td}>{mark(take.checks[key])}</td>
              </tr>
            ))}
            <tr data-testid="p3-cmp-time">
              <td className={td}>Vaqt</td>
              {before && <td className={cx(td, "tabular-nums")}>{formatClock(Math.round(before.seconds))}</td>}
              <td className={cx(td, "tabular-nums")}>{formatClock(Math.round(take.seconds))}</td>
            </tr>
            <tr data-testid="p3-cmp-peeks">
              <td className={td}>Skeletga qaradingiz</td>
              {before && <td className={td}>{COMPARE_COPY.times(before.peeks)}</td>}
              <td className={td}>{COMPARE_COPY.times(take.peeks)}</td>
            </tr>
          </tbody>
        </table>
        {take.peeks > 0 && (
          <p className="mt-3 text-label text-fg-muted" data-testid="p3-peek-note">
            {COMPARE_COPY.peekNote}
          </p>
        )}
      </Card>
      {hints.length > 0 && (
        <ul className="space-y-2" data-testid="p3-hints">
          {hints.map((h) => (
            <Hint key={h} id={h} />
          ))}
        </ul>
      )}
      {p3Memory.url && (
        <div>
          <PillAction size="md" variant="light" icon="sound" onClick={() => setListening((l) => !l)} testId="p3-listen">
            {COPY.listen}
          </PillAction>
          {listening && <audio controls src={p3Memory.url} className="mt-2 w-full" data-testid="practice-playback" />}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── lesson 4.5: the other side's conclusion ───────────────────────── */

export function FlipView({ side, onDone }: { side: "advantages" | "disadvantages"; onDone: Done }) {
  const other = otherSide(side);
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const [needTicks, setNeedTicks] = useState(false);
  const [ticked, setTicked] = useState({ side: false, reason: false });
  const [example, setExample] = useState(false);
  const reported = useRef(false);
  const record = (ok: boolean) => {
    setVerdict(ok);
    setNeedTicks(false);
    onDone(ok ? "ok" : "no", !reported.current);
    reported.current = true;
  };
  const take = useTake(25, (t) => (t.text !== null ? record(checkConclusion(t.text, other)) : setNeedTicks(true)));
  const retry = () => {
    setVerdict(null);
    setNeedTicks(false);
    setTicked({ side: false, reason: false });
    void take.reset();
  };
  return (
    <div className="space-y-3" data-testid="p3-flip" data-phase={take.phase}>
      {verdict === null && !needTicks && (
        <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4">
          <div className="flex items-center justify-between text-label text-fg-muted">
            <span>{take.phase === "recording" ? "Yozilmoqda…" : "Tayyor bo’lsangiz, boshlang"}</span>
            <span className="tabular-nums" data-testid="p3-flip-clock">{formatClock(Math.floor(take.elapsed))}</span>
          </div>
          <div className="mt-3 space-y-2">
            {take.phase === "idle" ? (
              <PillAction size="lg" icon="mic" className="w-full" onClick={() => void take.begin()} testId="p3-flip-start">
                {COPY.say}
              </PillAction>
            ) : (
              <PillAction size="lg" icon="stop" className="w-full" onClick={() => void take.stop()} testId="p3-flip-stop">
                To’xtatish
              </PillAction>
            )}
            {take.phase === "recording" ? (
              <PillAction size="md" variant="light" icon="retry" className="w-full" onClick={() => void take.reset()} testId="p3-flip-restart">
                {COPY.retry}
              </PillAction>
            ) : (
              <PillAction size="md" variant="light" className="w-full" onClick={() => setExample((e) => !e)} testId="p3-flip-example">
                {COPY.example}
              </PillAction>
            )}
          </div>
          {example && <p className="mt-3 text-body" lang="en" data-testid="p3-flip-example-text">{FLIP_EXAMPLE(side)}</p>}
          <MicNotice problem={take.micProblem} />
        </Card>
      )}
      {needTicks && (
        <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p3-flip-selfcheck">
          <SelfCheckIntro />
          <ul className="space-y-1">
            <Tick id="side" checked={ticked.side} onChange={(v) => setTicked((t) => ({ ...t, side: v }))}>{COPY.flipSelfSide(other)}</Tick>
            <Tick id="reason" checked={ticked.reason} onChange={(v) => setTicked((t) => ({ ...t, reason: v }))}>{COPY.selfReason}</Tick>
          </ul>
          <SelfCheckConfirm testId="p3-flip-confirm" onClick={() => record(ticked.side && ticked.reason)} />
        </Card>
      )}
      {verdict === true && <Bubble tone="good">{COPY.flipOk}</Bubble>}
      {verdict === false && (
        <>
          <Bubble tone="mistake">{stripMarker(COPY.flipMiss(other))}</Bubble>
          <PillAction variant="light" icon="retry" onClick={retry} testId="p3-flip-retry">
            {COPY.retry}
          </PillAction>
        </>
      )}
    </div>
  );
}

/* ───────────────────────── lesson 4.6: the student's own answer ───────────────────────── */

/** "To’liq javobimni ko’rish": what the browser heard of the answer, or (where it heard nothing) the points chosen in the preparation. */
export function MyAnswer({ cardId, prep }: { cardId: string; prep: string | undefined }) {
  const card = getPart3Card(cardId);
  const chosen = decodePrep(prep);
  const points = chosen ? [...chosen.forPicks.map((i) => card.forPoints[i]), ...chosen.againstPicks.map((i) => card.againstPoints[i])] : [];
  return (
    <details className="lesson-pop max-w-[95%] rounded-tile bg-card p-4" data-testid="p3-my-answer">
      <summary className="cursor-pointer text-body font-semibold">To’liq javobimni ko’rish</summary>
      {p3Memory.text ? (
        <p className="mt-3 text-body" lang="en">{p3Memory.text}</p>
      ) : (
        <ul className="mt-3 space-y-1 text-body" lang="en">
          {points.map((p) => <li key={p}>{p}</li>)}
        </ul>
      )}
    </details>
  );
}
