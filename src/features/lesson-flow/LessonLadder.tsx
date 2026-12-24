"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Card, Icon, PillAction, ProgressBar, cx } from "@/components/ds";
import { RULES, type AnswerCheck, type LessonContext, type Rule } from "@/content/lesson-flow";
import { formatClock, type Sentence } from "@/domain/part2/answer";
import { checkQ3 } from "@/domain/part2/chunk-rounds";
import { ADDED_IDS, Q3_SAMPLE, ROLES, bridgeLines, emergencyExit, helpLines, middleCue, ladderAnswer, ladderCard, ladderDetails } from "@/domain/part2/ladder";
import { PLACEHOLDER_COPY } from "@/content/lesson-flow/placeholder-copy";
import { track } from "@/features/speaking-practice/lib/analytics";
import { matchShare, PASS_SHARE } from "@/domain/part2/speech-match";
import { useSpeechCheck } from "@/features/part2/speech";
import { HelpNotice, SpeakButton, micMessage } from "./LessonHelp";
import { ResultMark, SelfCheckConfirm, SelfCheckIntro } from "./SelfCheck";
import { useAudioRecorder, type RecorderErrorKind } from "@/features/speaking-practice/hooks/useAudioRecorder";
import { ListenButton, SentencesText } from "./LessonChunks";

/*
 * Lessons 6–8, in the app's own design language (as lessons 3–5): white cards on the grey page, grey chips and wells, the
 * soft green only behind right answers, a thin amber line beside a problem, the black button for the one main action.
 */

/** A message line inside an interactive piece (the lesson's own bubble look). */
function Say({ children, good = false, testId }: { children: React.ReactNode; good?: boolean; testId?: string }) {
  return (
    <div className={cx("lesson-pop flex max-w-[90%] items-start gap-2 rounded-2xl rounded-bl-md px-4 py-2.5 shadow-card", "bg-card")} data-testid={testId}>
      {good && <Icon name="check" size={16} className="mt-1 shrink-0" />}
      <p className="min-w-0 text-lead">{children}</p>
    </div>
  );
}

/* ───────────────────────── preparation minute ───────────────────────── */

export const PREP_SECONDS = 60;

export function BridgeMap({ ctx }: { ctx: LessonContext }) {
  const rows = [
    [`O’qituvchingiz · my ${ladderDetails(ctx.details, ctx.extras).subject} teacher`, `${ctx.extras.grade || "[grade]"}-sinfdagi maslahat`],
    [`Do’stingiz · my friend ${ctx.extras.friend1 || "[friend1]"}`, "Ingliz tilini jiddiy o’rganishga qaror"],
    ["Ota-onangiz · my parents", `Har kuni ${ctx.extras.hours || "[hours]"} soat o’qish`],
    ["Oilangiz · my family", "Birinchi mock imtihondagi past ball"],
    ["", "Natija kuni"],
    ["", "Universitetga kirish"],
  ];
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="bridge-map">
      <h2 className="mb-2 text-body font-semibold">Hikoya xaritasi</h2>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-label">
        <p className="font-semibold">ODAMLAR</p><p className="font-semibold">LAHZALAR</p>
        {rows.map(([person, moment], i) => <Fragment key={i}><p className="min-w-0 break-words">{person}</p><p className="min-w-0 break-words">{moment}</p></Fragment>)}
      </div>
    </Card>
  );
}

export function BridgeMapPeek({ ctx }: { ctx: LessonContext }) {
  const [open, setOpen] = useState(false);
  return <div className="max-w-[95%] space-y-2"><PillAction size="md" variant="light" onClick={() => setOpen((value) => !value)} testId="bridge-map-peek">Xaritani ko’rish</PillAction>{open && <BridgeMap ctx={ctx} />}</div>;
}

export function BridgeAttempt({ ctx, enabled = true, phrases, onResult, onRetry }: { ctx: LessonContext; enabled?: boolean; phrases?: [string, string]; onResult: (result: string) => void; onRetry: () => void }) {
  const recorder = useAudioRecorder();
  const speech = useSpeechCheck();
  const [phase, setPhase] = useState<"idle" | "recording" | "selfcheck" | "result">("idle");
  const [seconds, setSeconds] = useState(0);
  const [checks, setChecks] = useState({ start: false, end: false });
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const heard = useRef("");
  const began = useRef(0);
  const saved = useRef(false);
  useEffect(() => () => { if (playbackUrl) URL.revokeObjectURL(playbackUrl); }, [playbackUrl]);
  const finish = useCallback(() => {
    if (saved.current) return;
    saved.current = true;
    const text = heard.current.toLowerCase();
    if (speech.supported && text) {
      const name = ctx.extras.friend1?.trim().toLowerCase();
      const found = phrases
        ? { start: text.includes(phrases[0].toLowerCase()), end: text.includes(phrases[1].toLowerCase()) }
        : { start: /\bfriend\b/.test(text) && (!name || text.includes(name)), end: /\bforgave\b/.test(text) };
      setChecks(found);
      setPhase("result");
      onResult(`${found.start ? "yes" : "no"}-${found.end ? "yes" : "no"}`);
    } else setPhase("selfcheck");
  }, [ctx.extras.friend1, onResult, phrases, speech.supported]);
  const stop = useCallback(() => {
    if (phase !== "recording") return;
    // The real time of the try, from the clock (the 200 ms tick may not have run yet when the stop comes quickly).
    setSeconds(Math.min(30, (performance.now() - began.current) / 1000));
    speech.stop();
    void recorder.stop().then((recording) => {
      if (recording?.blob) setPlaybackUrl(URL.createObjectURL(recording.blob));
      recorder.discard();
      recorder.releaseStream();
      window.setTimeout(finish, 500);
    });
  }, [finish, phase, recorder, speech]);
  useEffect(() => {
    if (phase !== "recording") return;
    const id = window.setInterval(() => {
      const elapsed = Math.min(30, (performance.now() - began.current) / 1000);
      setSeconds(elapsed);
      if (elapsed >= 30) stop();
    }, 200);
    return () => window.clearInterval(id);
  }, [phase, stop]);
  const begin = async () => {
    saved.current = false;
    heard.current = "";
    setChecks({ start: false, end: false });
    setPlaybackUrl(null);
    setSeconds(0);
    began.current = performance.now();
    setPhase("recording");
    const hasMic = await recorder.requestMicrophone();
    if (hasMic) recorder.start();
    if (speech.supported) speech.start((text) => { heard.current = text; });
  };
  const confirm = () => {
    setPhase("result");
    onResult(`${checks.start ? "yes" : "no"}-${checks.end ? "yes" : "no"}`);
  };
  if (!enabled) return null;
  const rowLabels = phrases ?? ["BOSHIda kim va nima bo’lgani", "OXIRIda kechirganingiz va munosabatingiz qanday o’zgargani"];
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="bridge-attempt" data-phase={phase}>
      {phase === "idle" && <PillAction size="lg" icon="mic" onClick={begin} testId="bridge-record-start">Gapirish</PillAction>}
      {phase === "recording" && <Card className="!p-4"><p className="text-label text-fg-muted">{`0:${String(Math.floor(30 - seconds)).padStart(2, "0")}`}</p><PillAction size="md" variant="light" onClick={stop} testId="bridge-record-stop">To’xtatish</PillAction></Card>}
      {phase === "selfcheck" && <Card className="space-y-2 !p-4" data-testid="bridge-selfcheck">
        <SelfCheckIntro playback={playbackUrl} playbackTestId="bridge-selfcheck-playback" />
        <label className="flex min-h-11 items-center gap-3"><input data-testid="bridge-tick-start" type="checkbox" checked={checks.start} onChange={(e) => setChecks((v) => ({ ...v, start: e.target.checked }))} />{rowLabels[0]}</label>
        <label className="flex min-h-11 items-center gap-3"><input data-testid="bridge-tick-end" type="checkbox" checked={checks.end} onChange={(e) => setChecks((v) => ({ ...v, end: e.target.checked }))} />{rowLabels[1]}</label>
        <SelfCheckConfirm onClick={confirm} testId="bridge-selfcheck-confirm" />
      </Card>}
      {phase === "result" && <Card className="!p-4" data-testid="bridge-result">
        <p className={cx("flex items-center gap-2 py-1", !checks.start && "text-fg-muted")}><ResultMark ok={checks.start} /> {rowLabels[0]}</p>
        <p className={cx("flex items-center gap-2 py-1", !checks.end && "text-fg-muted")}><ResultMark ok={checks.end} /> {rowLabels[1]}</p>
        {Math.round(seconds) >= 1 && <p className="mt-2 flex items-center gap-2 text-label text-fg-muted" data-testid="bridge-time"><Icon name="clock" size={16} /> Vaqt · {Math.round(seconds)}s</p>}
        {playbackUrl && <div className="mt-3"><p className="mb-1 text-label font-semibold text-fg-muted">Yozuvimni tinglash</p><audio controls src={playbackUrl} className="w-full" data-testid="bridge-playback" /></div>}
        <PillAction size="md" variant="light" className="mt-3" onClick={() => { onRetry(); setPhase("idle"); }} testId="bridge-attempt-retry">Qayta urinish</PillAction>
      </Card>}
    </div>
  );
}

/**
 * "Yordam" with the MIDDLE cue (item 40): easy cards show the key phrases, normal cards one cue word per sentence, hard cards
 * no card at all, only a counted "Ko’rish" that shows the cue words.
 */
function HelpBlock({ cardKey, ctx }: { cardKey: string; ctx: LessonContext }) {
  const [peeks, setPeeks] = useState(0);
  const lines = helpLines(cardKey, ctx.details, ctx.extras);
  const mid = middleCue(cardKey, ctx.details, ctx.extras);
  if (mid.tier === "easy") return <HelpCard title="Yordam" lines={[...lines, `${PLACEHOLDER_COPY.middleLabel}: ${mid.phrases}`]} />;
  if (mid.tier === "normal") return <HelpCard title="Yordam" lines={[...lines, `${PLACEHOLDER_COPY.middleLabel}: ${mid.cues}`]} />;
  return (
    <div className="max-w-[95%] space-y-2" data-testid="middle-peek-block">
      <PillAction
        size="md"
        variant="light"
        onClick={() => {
          setPeeks((n) => n + 1);
          track("middle_cue_peek", { properties: { card: cardKey, peeks: peeks + 1 } });
        }}
        testId="middle-peek"
      >
        Ko’rish
      </PillAction>
      {peeks > 0 && <HelpCard title="Yordam" lines={[`${PLACEHOLDER_COPY.middleLabel}: ${mid.cues}`]} />}
    </div>
  );
}

function HelpCard({ title, lines }: { title: string; lines: string[] }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="help-card">
      <h2 className="mb-2 text-body font-semibold">{title}</h2>
      <ul className="space-y-1.5" lang="en">
        {lines.map((line) => (
          <li key={line} className="text-body">
            {line}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/**
 * The one-minute preparation: a countdown; “Tayyorman” ends the wait. Easy and normal cards show their help; hard cards
 * none, and in the exam mode (lesson 8) no card does.
 */
export function PrepView({ cardKey, ctx, exam = false, startOnTap = true, mapPeek = false, finishEarly = true, hideHelp = false, onDone }: { cardKey: string; ctx: LessonContext; exam?: boolean; startOnTap?: boolean; mapPeek?: boolean; finishEarly?: boolean; hideHelp?: boolean; onDone: () => void }) {
  const [left, setLeft] = useState(PREP_SECONDS);
  const [started, setStarted] = useState(!startOnTap);
  const [showMap, setShowMap] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const finished = left === 0;
  const reported = useRef(false);
  // Told once, whichever comes first: the minute runs out or “Tayyorman”.
  const ready = useCallback(() => {
    if (reported.current) return;
    reported.current = true;
    onDone();
  }, [onDone]);
  useEffect(() => {
    if (!started || left === 0) return;
    const id = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(id);
  }, [started, left]);
  useEffect(() => {
    if (finished) ready();
  }, [finished, ready]);
  return (
    <>
      <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="prep" data-exam={exam || undefined}>
        <div className="flex items-center justify-between text-label text-fg-muted">
          <span>Tayyorlanish</span>
          <span className="tabular-nums" data-testid="prep-clock">
            {finished ? "Vaqt tugadi" : formatClock(left)}
          </span>
        </div>
        <ProgressBar value={(PREP_SECONDS - left) / PREP_SECONDS} label="Tayyorlanish vaqti" className="mt-2" />
        {!started && (
          <PillAction size="lg" icon="clock" className="mt-3 w-full" onClick={() => setStarted(true)} testId="prep-start">
            Tayyorlanishni boshlash
          </PillAction>
        )}
        {started && !finished && finishEarly && (
          <PillAction size="lg" variant="light" className="mt-3 w-full" onClick={ready} testId="prep-ready">
            Tayyorman
          </PillAction>
        )}
      </Card>
      {mapPeek && (
        <div className="max-w-[95%] space-y-2">
          <PillAction size="md" variant="light" onClick={() => setShowMap((v) => !v)} testId="bridge-map-peek">Xaritani ko’rish</PillAction>
          <PillAction size="md" variant="light" onClick={() => setShowHint((v) => !v)} testId="bridge-hint">Maslahat</PillAction>
          {showMap && <BridgeMap ctx={ctx} />}
          {showHint && <Card className="!p-4" data-testid="bridge-hint-copy">Do’stingiz sizni qanday xafa qilishi mumkin edi? Masalan, sir haqida.</Card>}
        </div>
      )}
      {!exam && !hideHelp && <HelpBlock cardKey={cardKey} ctx={ctx} />}
    </>
  );
}

/* ───────────────────────── the answer, in parts ───────────────────────── */

const PARTS_BAR = [
  { name: "Boshi", from: 0, to: 15 },
  { name: "O’rtasi", from: 15, to: 70 },
  { name: "Oxiri", from: 70, to: 90 },
  { name: "3-savol", from: 90, to: 120 },
] as const;

/** The 2-minute bar, marked by part (8px segments, sentence-case labels, the part being spoken now in bold): Boshi · O’rtasi · Oxiri · 3-savol. */
function PartsBar({ elapsed }: { elapsed: number }) {
  return (
    <div className="mt-2" data-testid="parts-bar" aria-hidden="true">
      <div className="flex h-2 gap-0.5">
        {PARTS_BAR.map((part) => {
          const share = Math.min(1, Math.max(0, (elapsed - part.from) / (part.to - part.from)));
          return (
            <span key={part.name} className="h-full overflow-hidden rounded-full bg-well" style={{ flexGrow: part.to - part.from, flexBasis: 0 }}>
              <span className="block h-full rounded-full bg-accent" style={{ width: `${share * 100}%` }} />
            </span>
          );
        })}
      </div>
      <div className="mt-1 flex gap-0.5 text-caption text-fg-muted">
        {PARTS_BAR.map((part) => {
          const current = elapsed >= part.from && elapsed < part.to;
          return (
            <span key={part.name} className={cx("min-w-0 truncate", current ? "font-bold text-fg" : "font-normal")} style={{ flexGrow: part.to - part.from, flexBasis: 0 }} data-current={current || undefined}>
              {part.name}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const Q3_STEPS = [
  { id: "people", label: "Umumiy fikr (“people”)", hint: "Umumiy fikr yo’q: “people” so’zini ishlating" },
  { id: "because", label: "Sabab (“because”)", hint: "Sabab yo’q: “because” bilan sababni ayting" },
  { id: "example", label: "Misol (“for example”)", hint: "Misol yo’q: “for example” bilan misol keltiring" },
] as const;
type StepId = (typeof Q3_STEPS)[number]["id"];
const SELF_CHECKS: ReadonlyArray<{ id: "q1" | "q2" | "fluency"; label: string }> = [
  { id: "q1", label: "1-savolga javob berdim (BOSHI)" },
  { id: "q2", label: "2-savolga javob berdim (OXIRI)" },
  { id: "fluency", label: "Ravon gapirdim, uzoq to’xtamadim" },
];
type Phase = "idle" | "recording" | "result";

/**
 * Lesson 6: the whole answer in up to 2 minutes, marked by part, with the emergency exit shown at 1:30 (practice only).
 * The time is read from the microphone recording itself (every phone); the question-3 words use the browser's
 * speech-to-text where there is one, otherwise the student ticks them; Q1, Q2 and fluency are always a self-check. The
 * recording can be played back. Nothing is scored or sent; the recording is thrown away on leaving.
 *
 * The exam mode (lesson 8, “Yakuniy sinov”): one take, no help, no 1:30 banner; the self-check asks only for questions 1
 * and 2. `onCheck` hears the free checks of the take (again whenever the student ticks something).
 */
export function PracticeView({
  cardKey,
  ctx,
  exam = false,
  onDone,
  onCheck,
}: {
  cardKey: string;
  ctx: LessonContext;
  exam?: boolean;
  onDone: (seconds: number) => void;
  onCheck?: (check: AnswerCheck) => void;
}) {
  const recorder = useAudioRecorder();
  const speech = useSpeechCheck();
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [found, setFound] = useState<Record<StepId, boolean> | null>(null);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [micProblem, setMicProblem] = useState<RecorderErrorKind | null>(null);
  useEffect(() => {
    // Why the microphone did not open (the recorder clears its own error when the take is thrown away).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (recorder.error) setMicProblem(recorder.error);
  }, [recorder.error]);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const startedAt = useRef(0);
  // When the take started (wall clock): tells one take's checks from the next.
  const [takeAt, setTakeAt] = useState(0);
  const stopRequested = useRef(false);
  const heard = useRef<string | null>(null);
  const recorded = useRef<{ seconds: number; blob: Blob | null } | null>(null);
  const finalised = useRef(false);

  useEffect(() => {
    if (phase !== "recording") return;
    const id = window.setInterval(() => setElapsed((performance.now() - startedAt.current) / 1000), 250);
    return () => window.clearInterval(id);
  }, [phase]);
  useEffect(
    () => () => {
      if (playbackUrl) URL.revokeObjectURL(playbackUrl);
    },
    [playbackUrl],
  );

  /** Both the recording and (where there is one) the speech check have finished. */
  const finalise = useCallback(() => {
    if (finalised.current || !recorded.current) return;
    finalised.current = true;
    const { seconds: length, blob } = recorded.current;
    setSeconds(length);
    if (blob) setPlaybackUrl(URL.createObjectURL(blob));
    const text = heard.current?.trim() ?? "";
    if (speech.supported && text) {
      const r = checkQ3(text);
      setFound({ people: r.people, because: r.because, example: r.example });
    } else setFound(null);
    setPhase("result");
    onDone(length);
  }, [speech.supported, onDone]);

  const stopTake = useCallback(async () => {
    if (stopRequested.current) return;
    stopRequested.current = true;
    const rec = await recorder.stop();
    // The time is the recording's own; only if no recording could be made is the clock used.
    recorded.current = { seconds: rec ? rec.durationMs / 1000 : (performance.now() - startedAt.current) / 1000, blob: rec?.blob ?? null };
    recorder.discard();
    recorder.releaseStream();
    if (speech.supported && heard.current === null) {
      speech.stop();
      // Some browsers never report the end: do not wait for ever.
      window.setTimeout(finalise, 1500);
    } else finalise();
  }, [recorder, speech, finalise]);

  // A safety stop at 2:30, so a forgotten recording does not run on.
  useEffect(() => {
    if (phase === "recording" && elapsed >= 150) void stopTake();
  }, [phase, elapsed, stopTake]);

  const begin = async () => {
    stopRequested.current = false;
    finalised.current = false;
    heard.current = null;
    recorded.current = null;
    setFound(null);
    setTicked({});
    setElapsed(0);
    setPlaybackUrl(null);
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
    setTakeAt(Date.now());
    setPhase("recording");
  };

  const card = ladderCard(cardKey);
  const hard = card.tier === "hard";
  const bridge = hard && !exam ? bridgeLines(cardKey, ctx.details, ctx.extras, ctx.role) : null;
  const q3 = found ?? ticked;
  const short = seconds < 100;
  const over = seconds > 120;
  const showExit = !exam && phase === "recording" && elapsed >= 90;
  const selfChecks = exam ? SELF_CHECKS.filter((c) => c.id !== "fluency") : SELF_CHECKS;

  // The take's free checks, told again whenever the student ticks something.
  useEffect(() => {
    if (phase !== "result" || !onCheck) return;
    onCheck({
      card: cardKey,
      at: takeAt,
      seconds: Math.round(seconds),
      q3: { people: !!q3.people, because: !!q3.because, example: !!q3.example },
      q1: !!ticked.q1,
      q2: !!ticked.q2,
    });
    // onCheck is a new function on every render of the lesson; the checks are what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, cardKey, takeAt, seconds, found, ticked]);

  return (
    <div className="space-y-3" data-testid={`practice-${cardKey}`} data-phase={phase} data-exam={exam || undefined}>
      {phase === "result" && bridge && <>
        <Say>Mana bitta misol</Say>
        <LadderText cardKey={cardKey} part="example" ctx={ctx} />
      </>}
      {phase !== "result" && !exam && <HelpBlock cardKey={cardKey} ctx={ctx} />}
      {phase !== "result" && (
        <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4">
          <div className="flex items-center justify-between text-label text-fg-muted">
            <span>{phase === "recording" ? "Yozilmoqda…" : "Tayyor bo’lsangiz, boshlang"}</span>
            <span className="tabular-nums" data-testid="practice-clock">
              {formatClock(Math.floor(phase === "recording" ? Math.min(elapsed, 150) : 0))} / 2:00
            </span>
          </div>
          <PartsBar elapsed={phase === "recording" ? elapsed : 0} />
          {showExit && (
            <p role="status" data-testid="exit-banner" className="mt-3 flex items-start gap-2 rounded-tile border-l-2 border-mark bg-well px-3 py-2 text-label">
              <Icon name="clock" size={16} className="mt-0.5 shrink-0" />
              <span>
                <span className="font-semibold">1:30!</span> Favqulodda chiqish: <span lang="en">“{emergencyExit(cardKey, ctx.details, ctx.extras)}”</span> → keyin 3-savol
              </span>
            </p>
          )}
          <div className="mt-3">
            {phase === "idle" ? (
              <PillAction size="lg" icon="mic" className="w-full" onClick={() => void begin()} testId="practice-start">
                Gapirish
              </PillAction>
            ) : (
              <PillAction size="lg" icon="stop" className="w-full" onClick={() => void stopTake()} testId="practice-stop">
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

      {phase === "result" && (
        <>
          <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="practice-result">
            <p className="flex items-center gap-2 text-body font-semibold" data-testid="practice-time">
              <Icon name="clock" size={16} />
              <span className="tabular-nums">{formatClock(Math.round(seconds))}</span>
            </p>
            <h3 className="mt-3 text-label font-semibold text-fg-muted">3-savol formulasi</h3>
            <ul className="mt-1 space-y-1">
              {Q3_STEPS.map((step) =>
                found ? (
                  <li
                    key={step.id}
                    data-step={step.id}
                    data-found={found[step.id] ? "yes" : "no"}
                    className={cx("flex items-start gap-2 text-body", !found[step.id] && "text-fg-muted")}
                  >
                    <ResultMark ok={!!found[step.id]} className="mt-1" />
                    <span>
                      <span className="sr-only">{found[step.id] ? "Bor: " : "Yo’q: "}</span>
                      {found[step.id] ? step.label : step.hint}
                    </span>
                  </li>
                ) : (
                  <li key={step.id}>
                    <label className="flex min-h-11 items-center gap-3 text-body">
                      <input
                        type="checkbox"
                        className="size-5 accent-[var(--color-primary)]"
                        checked={!!ticked[step.id]}
                        onChange={(e) => setTicked((t) => ({ ...t, [step.id]: e.target.checked }))}
                        data-testid={`tick-${step.id}`}
                      />
                      {step.label}
                    </label>
                  </li>
                ),
              )}
            </ul>
            <h3 className="mt-3 text-label font-semibold text-fg-muted">O’zingizni tekshiring</h3>
            <ul className="mt-1 space-y-1">
              {selfChecks.map((check) => (
                <li key={check.id}>
                  <label className="flex min-h-11 items-center gap-3 text-body">
                    <input
                      type="checkbox"
                      className="size-5 accent-[var(--color-primary)]"
                      checked={!!ticked[check.id]}
                      onChange={(e) => setTicked((t) => ({ ...t, [check.id]: e.target.checked }))}
                      data-testid={`tick-${check.id}`}
                    />
                    {check.label}
                  </label>
                </li>
              ))}
            </ul>
            {playbackUrl && (
              <div className="mt-3">
                <p className="mb-1 text-label font-semibold text-fg-muted">Yozuvimni tinglash</p>
                <audio controls src={playbackUrl} className="w-full" data-testid="practice-playback" />
              </div>
            )}
          </Card>
          {short && <Say testId="practice-short">Biroz qisqa. O’rtasini to’liq aytishga harakat qiling.</Say>}
          {over && <Say testId="practice-over">3-savolga vaqt qolmadi. 1:30 da favqulodda chiqishni ishlating.</Say>}
          {!short && !over && Q3_STEPS.every((s) => q3[s.id]) && <Say good>Zo’r! Vaqtga sig’dingiz va 3-savolga javob berdingiz.</Say>}
          {!exam && (
          <PillAction
            variant="light"
            icon="retry"
            testId="practice-retry"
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

/* ───────────────────────── lesson 8: the final test next to lesson 6 ───────────────────────── */

/** The rows of the comparison: the free checks only (time, the question-3 words, the self-check for questions 1 and 2). */
const COMPARE_ROWS: ReadonlyArray<{ id: string; label: string; ok: (c: AnswerCheck) => boolean }> = [
  ...Q3_STEPS.map((step) => ({ id: step.id, label: step.label, ok: (c: AnswerCheck) => c.q3[step.id] })),
  ...SELF_CHECKS.filter((c) => c.id !== "fluency").map((check) => ({ id: check.id, label: check.label, ok: (c: AnswerCheck) => (check.id === "q1" ? c.q1 : c.q2) })),
];

function Mark({ ok }: { ok: boolean }) {
  return (
    <span className={`inline-flex items-center ${ok ? "" : "text-fg-muted"}`}>
      <ResultMark ok={ok} />
      <span className="sr-only">{ok ? "Bor" : "Yo’q"}</span>
    </span>
  );
}

/**
 * Lesson 8: the final test's free checks next to the student's first whole answer in lesson 6 (kept in this browser;
 * without it, the final test's column alone). Nothing here is scored by AI.
 */
export function FinalCompare({ card, now, before }: { card: string; now?: AnswerCheck; before?: AnswerCheck }) {
  if (!now) return null;
  const columns = [...(before ? [{ id: "before", title: "6-dars", sub: ladderCard(before.card).short, check: before }] : []), { id: "now", title: "Yakuniy sinov", sub: ladderCard(card).short, check: now }];
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="final-compare">
      <table className="w-full text-body">
        <thead>
          <tr className="text-left align-bottom">
            <th scope="col" className="pb-2" />
            {columns.map((c) => (
              <th key={c.id} scope="col" className="pb-2 pl-3 text-label font-semibold" data-testid={`compare-${c.id}`}>
                {c.title}
                <span className="block font-normal text-fg-muted" lang="en">
                  {c.sub}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-line">
            <th scope="row" className="py-2 text-left font-normal">
              <span className="inline-flex items-center gap-2">
                <Icon name="clock" size={16} />
                <span className="sr-only">Vaqt</span>
              </span>
            </th>
            {columns.map((c) => (
              <td key={c.id} className="py-2 pl-3 tabular-nums" data-testid={`compare-${c.id}-time`}>
                {formatClock(Math.round(c.check.seconds))}
              </td>
            ))}
          </tr>
          {COMPARE_ROWS.map((row) => (
            <tr key={row.id} className="border-t border-line">
              <th scope="row" className="py-2 text-left font-normal">
                {row.label}
              </th>
              {columns.map((c) => (
                <td key={c.id} className="py-2 pl-3" data-testid={`compare-${c.id}-${row.id}`} data-ok={row.ok(c.check) ? "yes" : "no"}>
                  <Mark ok={row.ok(c.check)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/* ───────────────────────── hard cards: show, bridge, example ───────────────────────── */

/** A sentence list with the bridge lines picked out in a grey well (the lines the student adds). */
function AnswerWithAdded({ sentences, added }: { sentences: readonly Sentence[]; added: ReadonlySet<string> }) {
  return (
    <div className="space-y-1.5" data-testid="ladder-answer">
      {sentences.map((s) =>
        added.has(s.id) ? (
          <div key={s.id} data-added="yes" className="rounded-tile bg-well px-2 py-1">
            <SentencesText sentences={[s]} />
          </div>
        ) : (
          <SentencesText key={s.id} sentences={[s]} />
        ),
      )}
    </div>
  );
}

/** Lesson 6, hard cards: the student's answer as it stands, the two lines to add, or the full example answer with them. */
export function LadderText({ cardKey, part, ctx }: { cardKey: string; part: "own" | "bridge" | "example"; ctx: LessonContext }) {
  const answer = ladderAnswer(cardKey, ctx.details, ctx.extras, ctx.role);
  const added = new Set<string>(ADDED_IDS);
  if (part === "own") {
    // What the story says before any bridge line: the card's intro and the exam-result sentence.
    const own = ladderAnswer("happy", ctx.details, ctx.extras);
    const sentences: Sentence[] = [answer.start[0], own.start[1]];
    return (
      <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="ladder-own">
        <h2 className="mb-2 text-body font-semibold">Sizning javobingiz</h2>
        <SentencesText sentences={sentences} />
      </Card>
    );
  }
  if (part === "bridge") {
    const start = answer.start.filter((s) => s.q === 1);
    const end = answer.end.filter((s) => s.id === "end-bridge" || s.id === "end-3");
    return (
      <div className="space-y-3" data-testid="ladder-bridge">
        <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4">
          <h2 className="mb-2 text-body font-semibold">① BOSHIGA</h2>
          <SentencesText sentences={start} />
        </Card>
        <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4">
          <h2 className="mb-2 text-body font-semibold">② OXIRIGA</h2>
          <SentencesText sentences={end} />
        </Card>
      </div>
    );
  }
  const q3 = Q3_SAMPLE[cardKey] ?? "";
  const full = [...answer.start, ...answer.middle1, ...answer.middle2, ...answer.end];
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="ladder-example">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-well text-fg-muted">
          <Icon name="quote" size={16} />
        </span>
        <p className="min-w-0 flex-1 text-label font-medium text-fg-muted">{ladderCard(cardKey).short} · 2:00</p>
        <ListenButton text={[...full.map((s) => s.text), q3].join(" ")} />
      </div>
      <div className="mt-2">
        <AnswerWithAdded sentences={full} added={added} />
        <p lang="en" className="mt-1.5 border-l-2 border-fg-subtle pl-2.5 text-body leading-7">
          <span className="mr-1.5 rounded-full bg-well px-1.5 py-0.5 align-middle text-caption font-semibold">Q3</span>
          {q3}
        </p>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-label text-fg-muted">
        <span className="rounded bg-well px-1.5 text-fg">kulrang blok</span> — qo’shilgan gap
      </p>
    </Card>
  );
}

/** Team card: the role to pick (the names are Aziz and Sardor). */
export function RoleForm({ role, onRole }: { role?: string; onRole: (role: string) => void }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="role-form">
      <fieldset className="space-y-2">
        <legend className="text-label font-medium text-fg-muted">Rolingiz nima edi?</legend>
        <div className="flex flex-wrap gap-2">
          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              lang="en"
              aria-pressed={role === r}
              data-testid={`role-${r}`}
              onClick={() => onRole(r)}
              className={cx(
                "h-11 rounded-full border px-4 text-lead font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                role === r ? "border-accent bg-accent-soft" : "border-line bg-card hover:bg-well",
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </fieldset>
    </Card>
  );
}

/* ───────────────────────── lesson 7: exam-day rules ───────────────────────── */

type SayPhase = "idle" | "listening" | "done";

/** One rule as a sheet: the fix, the exact words, the consequence (a thin amber line), “Misolni tinglash” and a quick say-it practice. */
function RuleSheet({ rule, onClose }: { rule: Rule; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const speech = useSpeechCheck();
  const [phase, setPhase] = useState<SayPhase>("idle");
  const [ok, setOk] = useState(false);
  const heard = useRef<string | null>(null);
  const stopRequested = useRef(false);
  const judged = useRef(false);
  // The cue-word rule is read by pointing at the words, not by voice: its words are not a sentence.
  const sayable = !!rule.words && !rule.words.includes("→");

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const judge = useCallback(
    (text: string | null) => {
      if (judged.current) return;
      judged.current = true;
      const target = (rule.words ?? "").replace(/…/g, " ");
      setOk(!text?.trim() ? true : matchShare(target, text) >= PASS_SHARE);
      setPhase("done");
    },
    [rule.words],
  );
  const startSay = () => {
    heard.current = null;
    stopRequested.current = false;
    judged.current = false;
    if (speech.supported) {
      speech.start((text) => {
        heard.current = text;
        if (stopRequested.current) judge(text);
      });
    }
    setPhase("listening");
  };
  const stopSay = () => {
    stopRequested.current = true;
    if (!speech.supported) return judge(null);
    if (heard.current !== null) return judge(heard.current);
    speech.stop();
    // Some browsers never report the end: do not wait for ever.
    window.setTimeout(() => judge(heard.current), 1500);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-fg/30 sm:items-center" data-testid="rule-sheet">
      <div role="dialog" aria-modal="true" aria-label={rule.title} className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-t-2xl bg-card shadow-card sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between px-4 pt-3">
          <h2 className="text-title font-semibold">{rule.title}</h2>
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
        <div className="space-y-3 overflow-y-auto px-4 pb-5">
          <p className="rounded-2xl rounded-bl-md bg-well px-4 py-2.5 text-lead">{rule.fix}</p>
          {rule.words && (
            <Card className="w-full !p-4 sm:!p-4" data-testid="rule-words">
              <p lang="en" className="text-body italic">
                {rule.words}
              </p>
              {sayable && (
                <div className="mt-3">
                  <SpeakButton size="sm" variant="light" text={rule.words!.replace(/…/g, "")} rate={0.9} testId="rule-listen">
                    Misolni tinglash
                  </SpeakButton>
                </div>
              )}
            </Card>
          )}
          {rule.consequence && (
            <p data-testid="rule-consequence" className="rounded-tile border-l-2 border-mark bg-well px-3 py-2 text-label">
              {rule.consequence}
            </p>
          )}
          {sayable && (
            <div className="space-y-2">
              {phase === "idle" && (
                <PillAction size="lg" icon="mic" className="w-full" onClick={startSay} testId="rule-practice">
                  Mashq: gapni ayting
                </PillAction>
              )}
              {phase === "listening" && (
                <PillAction size="lg" icon="stop" className="w-full" onClick={stopSay} testId="rule-done">
                  {speech.supported ? "Tayyor" : "Aytdim"}
                </PillAction>
              )}
              {phase === "done" && (
                <>
                  <Say good={ok}>{ok ? "Zo’r! Aynan shunday ayting." : "Yana bir marta urinib ko’ring: gapni to’liq ayting."}</Say>
                  <PillAction variant="light" icon="retry" onClick={() => setPhase("idle")} testId="rule-again">
                    Qayta urinish
                  </PillAction>
                </>
              )}
            </div>
          )}
          <PillAction size="lg" variant="light" className="w-full" onClick={onClose} testId="rule-close">
            Yopish
          </PillAction>
        </div>
      </div>
    </div>
  );
}

/** Lesson 7: eight tappable rule cards (design-system icons); tapping one opens its sheet on the same screen. */
export function RulesView({ rules = RULES }: { rules?: readonly Rule[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const rule = rules.find((r) => r.id === open);
  return (
    <>
      <ul className="lesson-pop grid w-full grid-cols-1 gap-2" data-testid="rule-cards">
        {rules.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => {
                setOpen(r.id);
                setSeen((s) => ({ ...s, [r.id]: true }));
              }}
              data-testid={`rule-${r.id}`}
              className="flex min-h-14 w-full items-center gap-3 rounded-tile bg-card px-4 py-3 text-left shadow-card transition-colors hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-well text-fg-muted">
                <Icon name={r.icon} size={18} />
              </span>
              <span className="min-w-0 flex-1 text-lead font-medium">{r.title}</span>
              {seen[r.id] ? <Icon name="check" size={16} className="shrink-0" /> : <Icon name="chevronDown" size={16} className="-rotate-90 shrink-0 text-fg-subtle" />}
            </button>
          </li>
        ))}
      </ul>
      {rule && <RuleSheet rule={rule} onClose={() => setOpen(null)} />}
    </>
  );
}

/** The exam-day rules as a cheat sheet: every rule's fix and exact words on one page. */
export function CheatSheet({ onClose, rules = RULES, extra }: { onClose: () => void; rules?: readonly Rule[]; extra?: React.ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-fg/30 sm:items-center" data-testid="cheat-sheet">
      <div role="dialog" aria-modal="true" aria-label="Shpargalka" className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-t-2xl bg-card shadow-card sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between px-4 pt-3">
          <h2 className="text-title font-semibold">Shpargalka</h2>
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
        <ul className="space-y-3 overflow-y-auto px-4 pb-5">
          {rules.map((r) => (
            <li key={r.id}>
              <p className="flex items-center gap-2 text-caption font-semibold tracking-wide text-fg-muted">
                <Icon name={r.icon} size={14} /> {r.title}
              </p>
              <p className="mt-0.5 text-body">{r.fix}</p>
              {r.words && (
                <p lang="en" className="mt-0.5 text-body italic">
                  {r.words}
                </p>
              )}
            </li>
          ))}
          {extra && <li>{extra}</li>}
        </ul>
      </div>
    </div>
  );
}
