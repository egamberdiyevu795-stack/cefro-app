"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Card, Icon, PillAction, ProgressBar, cx } from "@/components/ds";
import type { Sentence } from "@/domain/part2/answer";
import { Q3_FRAME } from "@/domain/part2/answer";
import { FLIP_CARD, Q3_AIM_SECONDS, Q3_MIN_SECONDS, WARMUP_CUES, WARMUP_SECONDS, checkQ3, chunkSentences, flipPairs, middleSentences } from "@/domain/part2/chunk-rounds";
import { formatClock } from "@/domain/part2/answer";
import {
  START_TOPIC,
  startSentences,
  type ExtraDetails,
  type ReviewMarks,
  type StartDetails,
} from "@/domain/part2/start-details";
import { useAudioRecorder, type RecorderErrorKind } from "@/features/speaking-practice/hooks/useAudioRecorder";
import { useSpeechCheck } from "@/features/part2/speech";
import { HelpNotice, SpeakButton, micMessage } from "./LessonHelp";
import { SlotBadge } from "./LessonStart";

/*
 * Lessons 3–5, in the app's own design language: white cards on the grey page, grey chips for the words that change,
 * dashed boxes for the student's own details, the soft green only behind score lines and right answers, the black
 * button for the one main action. No accent colour here (that is for progress bars only).
 */

/* ───────────────────────── answer text ───────────────────────── */

/** The answer's sentences. Score lines (soft green) tap to show their one-line reason. With badges, a sentence that answers a card question starts with a Q badge and a thin bar. */
export function SentencesText({ sentences, badges = true }: { sentences: readonly Sentence[]; badges?: boolean }) {
  const [reason, setReason] = useState<string | null>(null);
  return (
    <div className="space-y-1.5 text-body leading-7" lang="en" data-testid="chunk-text">
      <p>
        {sentences.map((s) => (
          <span
            key={s.id}
            className={cx(s.q !== undefined && badges ? "mb-1.5 block border-l-2 border-fg-subtle pl-2.5" : "mr-1")}
            data-q={s.q}
          >
            {s.q !== undefined && badges && <span className="mr-1.5 rounded-full bg-well px-1.5 py-0.5 align-middle text-caption font-semibold text-fg">Q{s.q}</span>}
            {s.segments.map((g, i) => {
              if (g.kind === "slot") return <span key={i} className="rounded-full bg-well px-2 font-medium">{g.text}</span>;
              if (g.kind === "detail")
                return g.filled ? <span key={i}>{g.text}</span> : <span key={i} className="rounded-md border border-dashed border-fg-subtle px-1 text-fg-subtle">{g.text}</span>;
              if (g.kind === "score")
                return (
                  // A span, not a button: a button cannot flow with the text of the sentence.
                  <span
                    key={i}
                    role="button"
                    tabIndex={0}
                    data-testid="score-line"
                    aria-label={`${g.text}: ball beradigan gap. ${g.reason}`}
                    onClick={() => setReason((r) => (r === g.reason ? null : g.reason))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setReason((r) => (r === g.reason ? null : g.reason));
                      }
                    }}
                    className="cursor-pointer rounded bg-good px-0.5 [box-decoration-break:clone] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {g.text}
                  </span>
                );
              return <span key={i}>{g.text}</span>;
            })}{" "}
          </span>
        ))}
      </p>
      {reason && (
        <p role="status" data-testid="score-reason" className="rounded-tile bg-well px-3 py-2 text-label leading-5">
          {reason}
        </p>
      )}
    </div>
  );
}

function Legend({ slots }: { slots: boolean }) {
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-fg-muted">
      <span className="inline-flex items-center gap-1.5">
        <span className="rounded bg-good px-1.5 text-fg">yashil</span> ballni ko’taradi
      </span>
      {slots && (
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded-full bg-well px-2 text-fg">kulrang</span> savolga qarab o’zgaradi
        </span>
      )}
    </p>
  );
}

/** The student's own text of a MIDDLE half or the END (screens 3.3, 3b.1, 4.2). */
export function ChunkCard({
  chunk,
  title,
  legend,
  details,
  extras,
}: {
  chunk: "middle1" | "middle2" | "end";
  title?: string;
  legend?: boolean;
  details: StartDetails;
  extras: ExtraDetails;
}) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid={`chunk-card-${chunk}`}>
      {title && <h2 className="mb-2 text-body font-semibold">{title}</h2>}
      <SentencesText sentences={chunkSentences(chunk, details, extras)} />
      {legend && <Legend slots={chunk === "end"} />}
    </Card>
  );
}

/** A plain copy of a part to write by hand in the notebook (end of lessons 2–4). A home study aid only. */
export function NotebookCard({ part, details, extras }: { part: "start" | "middle1" | "middle" | "end"; details: StartDetails; extras: ExtraDetails }) {
  const lines =
    part === "start"
      ? startSentences(START_TOPIC, details).map((s) => s.map((p) => p.text).join(""))
      : (part === "middle" ? middleSentences(details, extras) : part === "middle1" ? chunkSentences("middle1", details, extras) : chunkSentences("end", details, extras)).map((s) => s.text);
  const title = part === "start" ? "BOSHI" : part === "middle1" ? "O’RTASI, 1-qism" : part === "middle" ? "O’RTASI" : "OXIRI";
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid={`notebook-${part}`}>
      <h2 className="mb-2 text-body font-semibold">Daftaringizga yozing: {title}</h2>
      <p lang="en" className="text-body leading-7">
        {lines.join(" ")}
      </p>
    </Card>
  );
}

/* ───────────────────────── the flip drill's help ───────────────────────── */

/** The five words that change from the happy set to the bad set. */
export function FlipHelp() {
  const pairs = flipPairs();
  return (
    <Card className="lesson-pop max-w-[90%] !p-4 sm:!p-4" data-testid="flip-help">
      <h2 className="mb-2 text-body font-semibold">Yordam</h2>
      <ul className="space-y-1" lang="en">
        {pairs.map((p, i) => (
          <li key={p.happy} className="flex items-start text-body">
            <SlotBadge n={i + 1} />
            <span>
              {p.happy} → {p.bad}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-label text-fg-muted">Savol: “{FLIP_CARD.title}”.</p>
    </Card>
  );
}

/* ───────────────────────── 20-second warm-up ───────────────────────── */

const PART_NAME = { start: "BOSHI", middle: "O’RTASI", end: "OXIRI" } as const;

/** The 20-second warm-up at the start of lessons 3–5: say the parts learned so far from cue words. Never blocks: the screen's button is always there. */
export function WarmUp({ parts, review }: { parts: Array<"start" | "middle" | "end">; review: ReviewMarks }) {
  const [left, setLeft] = useState(WARMUP_SECONDS);
  useEffect(() => {
    const id = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);
  const marked = parts.filter((p) => review[p]);
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="warmup">
      <div className="flex items-center justify-between text-label text-fg-muted">
        <span>Isinish</span>
        <span className="tabular-nums" data-testid="warmup-clock">
          {left > 0 ? formatClock(left) : "Vaqt tugadi"}
        </span>
      </div>
      <ProgressBar value={(WARMUP_SECONDS - left) / WARMUP_SECONDS} label="Isinish vaqti" className="mt-2" />
      <div className="mt-3 space-y-3">
        {parts.map((part) => (
          <div key={part}>
            <p className="text-label font-medium text-fg-muted">{PART_NAME[part]}</p>
            <ol className="mt-1 flex flex-wrap items-center gap-1.5" lang="en">
              {WARMUP_CUES[part].map((word, i, all) => (
                <li key={word} className="flex items-center gap-1.5">
                  <span className="rounded-full bg-well px-3 py-1 text-body font-medium">{word}</span>
                  {i < all.length - 1 && <span aria-hidden="true" className="text-fg-subtle">→</span>}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      {marked.length > 0 && (
        <p className="mt-3 rounded-tile bg-well px-3 py-2 text-label" data-testid="warmup-review">
          Eslatma: {marked.map((p) => PART_NAME[p]).join(" va ")} sizga qiyinroq tuyulgan edi. Avval shuni ayting.
        </p>
      )}
      <p className="mt-3 text-label text-fg-muted">Ovoz chiqarib ayting. Bu tekshiruv emas: tayyor bo’lsangiz, davom eting.</p>
    </Card>
  );
}

/* ───────────────────────── question 3: speak + quick check ───────────────────────── */

type Phase = "idle" | "recording" | "selfcheck" | "result";
const STEPS = [
  { id: "people", label: "Umumiy fikr (“people”)", hint: "Umumiy fikr yo’q: “people” so’zini ishlating" },
  { id: "because", label: "Sabab (“because”)", hint: "Sabab yo’q: “because” bilan sababni ayting" },
  { id: "example", label: "Misol (“for example”)", hint: "Misol yo’q: “for example” bilan misol keltiring" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

/**
 * Lesson 5.3: say the question-3 formula for about 30 seconds. The time is read from the microphone recording itself
 * (it works on every phone); the three words are checked with the browser's speech-to-text where there is one, and
 * otherwise the student ticks them. Not scored, nothing is sent, the recording is thrown away. Never blocks: once the
 * check is shown the lesson goes on; "Qayta urinish" is only offered.
 */
export function SpeakFormula({ onDone }: { onDone: () => void }) {
  const recorder = useAudioRecorder();
  const speech = useSpeechCheck();
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [found, setFound] = useState<Record<StepId, boolean>>({ people: false, because: false, example: false });
  const [ticked, setTicked] = useState<Record<StepId, boolean>>({ people: false, because: false, example: false });
  const [micProblem, setMicProblem] = useState<RecorderErrorKind | null>(null);
  const startedAt = useRef(0);
  const stopRequested = useRef(false);
  const heard = useRef<string | null>(null);
  const recorded = useRef<{ seconds: number } | null>(null);
  // Why the microphone did not open (the recorder clears its own error when the take is thrown away).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (recorder.error) setMicProblem(recorder.error);
  }, [recorder.error]);
  const finalised = useRef(false);

  useEffect(() => {
    if (phase !== "recording") return;
    const id = window.setInterval(() => setElapsed((performance.now() - startedAt.current) / 1000), 250);
    return () => window.clearInterval(id);
  }, [phase]);

  /** Both the recording and (where there is one) the speech check have finished. */
  const finalise = useCallback(() => {
    if (finalised.current || !recorded.current) return;
    finalised.current = true;
    setSeconds(recorded.current.seconds);
    const text = heard.current?.trim() ?? "";
    if (speech.supported && text) {
      const r = checkQ3(text);
      setFound({ people: r.people, because: r.because, example: r.example });
      setPhase("result");
      onDone();
    } else setPhase("selfcheck");
  }, [speech.supported, onDone]);

  const stopTake = useCallback(async () => {
    if (stopRequested.current) return;
    stopRequested.current = true;
    const rec = await recorder.stop();
    // The time is the recording's own; only if no recording could be made is the clock used.
    recorded.current = { seconds: rec ? rec.durationMs / 1000 : (performance.now() - startedAt.current) / 1000 };
    recorder.discard();
    recorder.releaseStream();
    if (speech.supported && heard.current === null) {
      speech.stop();
      // Some browsers never report the end: do not wait for ever.
      window.setTimeout(finalise, 1500);
    } else finalise();
  }, [recorder, speech, finalise]);

  // A safety stop at twice the aim, so a forgotten recording does not run on.
  useEffect(() => {
    if (phase === "recording" && elapsed >= Q3_AIM_SECONDS * 2) void stopTake();
  }, [phase, elapsed, stopTake]);

  const begin = async () => {
    stopRequested.current = false;
    finalised.current = false;
    heard.current = null;
    recorded.current = null;
    setElapsed(0);
    setMicProblem(null);
    const ok = await recorder.requestMicrophone();
    if (ok) recorder.start();
    if (speech.supported) {
      speech.start((text) => {
        heard.current = text;
        if (stopRequested.current) finalise();
      });
    }
    startedAt.current = performance.now();
    setPhase("recording");
  };

  const confirmSelf = () => {
    setFound(ticked);
    setPhase("result");
    onDone();
  };

  const short = seconds < Q3_MIN_SECONDS;
  const all = STEPS.every((s) => found[s.id]);

  return (
    <div className="space-y-3" data-testid="speak-q3" data-phase={phase}>
      {(phase === "idle" || phase === "recording") && (
        <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4">
          <div className="flex items-center justify-between text-label text-fg-muted">
            <span>{phase === "recording" ? "Yozilmoqda…" : "Tayyor bo’lsangiz, boshlang"}</span>
            <span className="tabular-nums" data-testid="speak-clock">
              {formatClock(Math.floor(phase === "recording" ? elapsed : 0))} / {formatClock(Q3_AIM_SECONDS)}
            </span>
          </div>
          <ProgressBar value={(phase === "recording" ? elapsed : 0) / Q3_AIM_SECONDS} label="Gapirish vaqti" className="mt-2" />
          <div className="mt-3">
            {phase === "idle" ? (
              <PillAction size="lg" icon="mic" className="w-full" onClick={() => void begin()} testId="speak-start">
                Gapirish
              </PillAction>
            ) : (
              <PillAction size="lg" icon="stop" className="w-full" onClick={() => void stopTake()} testId="speak-stop">
                To’xtatish
              </PillAction>
            )}
          </div>
          {micProblem && phase === "recording" && (
            <HelpNotice className="mt-3 max-w-none" testId="mic-help">
              {micMessage(micProblem)}
            </HelpNotice>
          )}
        </Card>
      )}

      {phase === "selfcheck" && (
        <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="speak-selfcheck">
          <h2 className="mb-1 text-body font-semibold">O’zingizni tekshiring</h2>
          <p className="mb-2 text-label text-fg-muted">Brauzeringiz so’zlarni tekshira olmaydi. Aytgan qadamlaringizni belgilang:</p>
          <ul className="space-y-1">
            {STEPS.map((step) => (
              <li key={step.id}>
                <label className="flex min-h-11 items-center gap-3 text-body">
                  <input
                    type="checkbox"
                    className="size-5 accent-[var(--color-primary)]"
                    checked={ticked[step.id]}
                    onChange={(e) => setTicked((t) => ({ ...t, [step.id]: e.target.checked }))}
                    data-testid={`tick-${step.id}`}
                  />
                  {step.label}
                </label>
              </li>
            ))}
          </ul>
          <PillAction size="lg" className="mt-3 w-full" onClick={confirmSelf} testId="speak-confirm">
            Tekshirish
          </PillAction>
        </Card>
      )}

      {phase === "result" && (
        <>
          <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="speak-result">
            <ul className="space-y-2">
              {STEPS.map((step) => (
                <li
                  key={step.id}
                  data-step={step.id}
                  data-found={found[step.id] ? "yes" : "no"}
                  // A missing step: the thin amber line beside it, never a fill.
                  className={cx("flex items-start gap-2 text-body", !found[step.id] && "border-l-2 border-mark pl-2")}
                >
                  {found[step.id] ? (
                    <Icon name="check" size={16} className="mt-1 shrink-0" />
                  ) : (
                    <Icon name="alert" size={16} className="mt-1 shrink-0 text-mark" />
                  )}
                  <span>
                    <span className="sr-only">{found[step.id] ? "Bor: " : "Yo’q: "}</span>
                    {found[step.id] ? step.label : step.hint}
                  </span>
                </li>
              ))}
              <li className="flex items-start gap-2 text-body" data-testid="speak-time">
                <Icon name="clock" size={16} className="mt-1 shrink-0" />
                <span className="tabular-nums">{formatClock(Math.round(seconds))}</span>
              </li>
            </ul>
          </Card>
          {all && !short && (
            <div className="lesson-pop flex max-w-[90%] items-start gap-2 rounded-2xl rounded-bl-md bg-good px-4 py-2.5 shadow-card" data-testid="speak-ok">
              <Icon name="check" size={16} className="mt-1 shrink-0" />
              <p className="text-lead">Zo’r! 3-savolga to’liq javob berdingiz.</p>
            </div>
          )}
          {short && (
            <p className="lesson-pop max-w-[90%] rounded-2xl rounded-bl-md bg-card px-4 py-2.5 text-lead shadow-card" data-testid="speak-short">
              Biroz qisqa. Misolni kengaytirib ko’ring.
            </p>
          )}
          {(!all || short) && (
            <PillAction
              variant="quiet"
              icon="retry"
              testId="speak-retry"
              onClick={() => {
                setPhase("idle");
                setElapsed(0);
              }}
            >
              Qayta urinish
            </PillAction>
          )}
        </>
      )}
    </div>
  );
}

/* ───────────────────────── the full answer ───────────────────────── */

/** The whole answer so far, grouped by part, with the Q badges (the END answers Q2, the Q3 frame is Q3). */
export function FullAnswerSheet({ includeQ3, details, extras, onClose }: { includeQ3: boolean; details: StartDetails; extras: ExtraDetails; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const start = startSentences(START_TOPIC, details).map((pieces, i): Sentence => ({
    id: `s${i}`,
    q: 1,
    text: pieces.map((p) => p.text).join(""),
    segments: pieces.map((p) =>
      p.kind === "score"
        ? { kind: "text" as const, text: p.text }
        : p.kind === "topic"
          ? { kind: "slot" as const, text: p.text || "▢" }
          : p.kind === "detail"
            ? { kind: "detail" as const, key: p.key, text: p.text || "▢", filled: p.filled }
            : { kind: "text" as const, text: p.text },
    ),
  }));
  const sections: Array<{ name: string; sentences: Sentence[] }> = [
    { name: "BOSHI", sentences: start },
    { name: "O’RTASI", sentences: middleSentences(details, extras) },
    { name: "OXIRI", sentences: chunkSentences("end", details, extras) },
  ];
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-fg/30 sm:items-center" data-testid="full-answer">
      <div role="dialog" aria-modal="true" aria-label="To’liq javobim" className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-t-2xl bg-card shadow-card sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between px-4 pt-3">
          <h2 className="text-title font-semibold">To’liq javobim</h2>
          <button
            ref={closeRef}
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="inline-flex size-11 items-center justify-center rounded-full text-fg-muted hover:bg-well hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Icon name="cross" size={20} />
          </button>
        </div>
        <div className="space-y-4 overflow-y-auto px-4 pb-5">
          {sections.map((section) => (
            <section key={section.name} aria-label={section.name}>
              <h3 className="mb-1 text-caption font-semibold tracking-wide text-fg-muted">{section.name}</h3>
              <SentencesText sentences={section.sentences} />
            </section>
          ))}
          {includeQ3 && (
            <section aria-label="3-SAVOL">
              <h3 className="mb-1 text-caption font-semibold tracking-wide text-fg-muted">3-SAVOL</h3>
              <p className="border-l-2 border-fg-subtle pl-2.5 text-body leading-7" lang="en" data-q={3}>
                <span className="mr-1.5 rounded-full bg-well px-1.5 py-0.5 align-middle text-caption font-semibold">Q3</span>
                {Q3_FRAME.join(" ")}
              </p>
              <p className="mt-1 text-label text-fg-muted">3-savol javobi sizning fikringiz: formula shu.</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── listening ───────────────────────── */

/** The "Tinglash" button of an audio card: the browser's voice (no sound file). */
export function ListenButton({ text }: { text: string }) {
  return <SpeakButton size="sm" text={text.replace(/\*\*/g, "")} rate={0.9} testId="audio-listen" />;
}
