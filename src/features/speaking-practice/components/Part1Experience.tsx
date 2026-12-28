"use client";

import { LeaveGuard } from "@/features/shell/LeaveGuard";
import { openInPlace } from "@/features/shell/nav-trail";
import { lessonsMapHref } from "@/features/lessons/part-map";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DemoLabel } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import type { RecordingLock } from "@/domain/consent";
import type { AttemptView } from "@/domain/speaking/attempt";
import type { QuestionSequenceTask } from "@/domain/speaking/question-sequence";
import type { PublicSpeakingTask } from "@/domain/speaking/task";
import { useAudioLevel } from "../hooks/useAudioLevel";
import { useQuestionSequence, type QuestionSequenceResult, type SequenceFailure } from "../hooks/useQuestionSequence";
import { setAnalyticsSession, track as trackEvent } from "../lib/analytics";
import { ApiError, fetchAttempt, startSession, submitRecording } from "../lib/api-client";
import type { EmbeddedPart } from "../lib/mock-embed";
import { demoScoringHref, retryGoalOf, type RetryGoal } from "../lib/practice-flow";
import { Part1BriefCard, Part1IntroCard, Part1QuestionCard, Part1SendingCard, PicturesCard } from "./part1-screens";
import { InlineNotice, MicrophoneState, RecordingLockedState, RetryGoalLoading, UploadFailedCard, type MicrophoneStateKind } from "./screens";

function newClientAttemptId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * The Part 1.1 / 1.2 practice (docs/part1-plan.md §1): introduction → questions one by one in ONE recording (paused
 * during each question's audio and the chime) → upload with the question offsets → the attempt's result page. A retry
 * (?retry=<id>) shows its goal on every screen and is sent with the previous attempt's id.
 *
 * Mock mode (`mock`, ?mock=1): the real player and recorder run, nothing is sent (no session, analytics or upload);
 * after the last question the demo "Baholanmoqda…" opens, then this task's demo result (a retry is judged against its goal).
 */
export function Part1Experience({
  task,
  sequence,
  mock = null,
  initialRetryOf = null,
  retryAttemptId = null,
  lock = null,
  paidPart = null,
  timeScale = 1,
  embedded = null,
  lesson = null,
}: {
  /** Opened from lesson 7 (`?lesson=7`): after scoring, the result page compares with the first scored attempt. */
  lesson?: 7 | null;
  /** Inside the full mock: starts by itself, hands its recording to the mock's runner, opens no session or result. */
  embedded?: EmbeddedPart | null;
  /** Pilot consent: why this caller may not record (null: they may). Locked: the brief shows the lock, no Start. */
  lock?: RecordingLock | null;
  /** "Part 1.1" when the lock is that part's price. */
  paidPart?: string | null;
  task: PublicSpeakingTask;
  sequence: QuestionSequenceTask;
  mock?: { demoRetry: string | null } | null;
  initialRetryOf?: AttemptView | null;
  retryAttemptId?: string | null;
  /** Mock mode only, for browser tests: shortens every timing. */
  timeScale?: number;
}) {
  const [retryOf, setRetryOf] = useState<AttemptView | null>(initialRetryOf);
  const [goalLoading, setGoalLoading] = useState(Boolean(retryAttemptId) && !initialRetryOf);
  const [run, setRun] = useState(0);
  const isMock = mock !== null;
  const sendsNothing = isMock || Boolean(embedded?.mock);

  // Opened from "Shu maqsad bilan qayta urinish": load that attempt's goal (a failed load starts without it, never stuck).
  useEffect(() => {
    if (!retryAttemptId || initialRetryOf) return;
    let cancelled = false;
    const timer = setTimeout(() => !cancelled && setGoalLoading(false), 10_000);
    fetchAttempt(retryAttemptId)
      .then(({ attempt }) => !cancelled && attempt.evaluation && setRetryOf(attempt))
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(timer);
        if (!cancelled) setGoalLoading(false);
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [retryAttemptId, initialRetryOf]);

  // One practice session per visit (real mode only), as on Part 2.
  const sessionIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (sendsNothing || embedded) return;
    let cancelled = false;
    startSession()
      .then(({ sessionId }) => {
        if (cancelled) return;
        sessionIdRef.current = sessionId;
        setAnalyticsSession(sessionId);
      })
      .catch(() => undefined);
    // `locked`: the screen opened on a lock (no answer can be recorded), so "opened" is not read as "ready to record".
    trackEvent("practice_opened", { taskId: task.id, properties: { locked: lock ?? "none" } });
    return () => {
      cancelled = true;
    };
    // The lock is fixed for the page (from the server): reading it here does not re-run the visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendsNothing, embedded, task.id]);

  return (
    <div className="space-y-4">
      {isMock && <DemoLabel variant="mode" className="bg-card" />}
      <Part1Run
        // "Qayta urinish" after a microphone problem, and "Maqsadsiz mashq qilish", start a fresh run.
        key={run}
        task={task}
        sequence={sequence}
        goal={retryGoalOf(retryOf)}
        goalLoading={goalLoading}
        retryOfId={retryOf?.id ?? null}
        mock={mock}
        sessionIdRef={sessionIdRef}
        timeScale={embedded ? (embedded.timeScale ?? 1) : isMock ? timeScale : 1}
        embedded={embedded}
        lesson={lesson}
        onDropGoal={retryOf ? () => setRetryOf(null) : undefined}
        onRestart={() => setRun((n) => n + 1)}
        lock={lock}
        paidPart={paidPart}
      />
    </div>
  );
}

const MIC_STATE: Record<SequenceFailure, MicrophoneStateKind> = {
  permission_denied: "permission_denied",
  no_microphone: "no_microphone",
  unsupported: "unsupported",
  recorder_failed: "recorder_failed",
  microphone_unavailable: "recorder_failed",
};

function Part1Run({
  task,
  lock,
  paidPart,
  sequence,
  goal,
  goalLoading,
  retryOfId,
  mock,
  sessionIdRef,
  timeScale,
  onDropGoal,
  onRestart,
  embedded,
  lesson,
}: {
  lesson: 7 | null;
  embedded: EmbeddedPart | null;
  task: PublicSpeakingTask;
  sequence: QuestionSequenceTask;
  goal: RetryGoal | null;
  goalLoading: boolean;
  retryOfId: string | null;
  mock: { demoRetry: string | null } | null;
  sessionIdRef: React.RefObject<string | null>;
  timeScale: number;
  onDropGoal?: () => void;
  onRestart: () => void;
  lock: RecordingLock | null;
  paidPart: string | null;
}) {
  const router = useRouter();
  const ready = useHydrated();
  const isMock = mock !== null;
  const sendsNothing = isMock || Boolean(embedded?.mock);
  const track: typeof trackEvent = useCallback((...args) => (sendsNothing ? undefined : trackEvent(...args)), [sendsNothing]);
  const [upload, setUpload] = useState<{ kind: "sending" } | { kind: "failed"; message: string } | null>(null);
  const resultRef = useRef<(QuestionSequenceResult & { url: string; key: string }) | null>(null);
  // The same recording, for rendering "Nusxasini yuklab olish" after a failed upload.
  const [saved, setSaved] = useState<{ url: string; mimeType: string } | null>(null);

  const send = useCallback(async () => {
    const result = resultRef.current;
    if (!result) return;
    setUpload({ kind: "sending" });
    try {
      const { attempt } = await submitRecording({
        taskId: task.id,
        sessionId: sessionIdRef.current,
        audio: result.recording.blob,
        durationMs: result.recording.durationMs,
        previousAttemptId: retryOfId,
        clientAttemptId: result.key,
        questionOffsetsMs: result.offsetsMs,
      });
      openInPlace(router, `/result/${encodeURIComponent(attempt.id)}${lesson === 7 ? "?lesson=7" : ""}`);
    } catch (error) {
      const message = error instanceof ApiError ? error.userMessage : "Javobingizni yuborishda xato yuz berdi.";
      track("upload_failed", { taskId: task.id, properties: { code: error instanceof ApiError ? error.code : "unknown" } });
      setUpload({ kind: "failed", message });
    }
  }, [task.id, sessionIdRef, retryOfId, router, track, lesson]);

  const onFinished = useCallback(
    (result: QuestionSequenceResult) => {
      track("recording_completed", { taskId: task.id, properties: { durationMs: Math.round(result.recording.durationMs), mimeType: result.recording.mimeType } });
      if (embedded) {
        // Inside the full mock: the runner uploads it (or, in mock mode, drops it) while the next part begins.
        embedded.onRecorded({
          blob: result.recording.blob,
          durationMs: result.recording.durationMs,
          mimeType: result.recording.mimeType,
          questionOffsetsMs: result.offsetsMs,
        });
        return;
      }
      if (mock) {
        // Mock mode: nothing is uploaded; the demo "Baholanmoqda…" takes over.
        openInPlace(router, demoScoringHref(task.id, retryOfId && mock.demoRetry ? mock.demoRetry : null));
        return;
      }
      const url = URL.createObjectURL(result.recording.blob);
      resultRef.current = { ...result, url, key: newClientAttemptId() };
      setSaved({ url, mimeType: result.recording.mimeType });
      void send();
    },
    [mock, embedded, router, task.id, retryOfId, send, track],
  );

  const onAudioFailure = useCallback(
    (failure: { index: number; cue: string; reason: string }) =>
      track("question_audio_failed", { taskId: task.id, properties: { question: failure.index + 1, cue: failure.cue, reason: failure.reason } }),
    [task.id, track],
  );

  const { state, phase, remainingMs, start, stream, recorderState } = useQuestionSequence({ task: sequence, timeScale, onFinished, onAudioFailure, audio: embedded?.audio });
  const level = useAudioLevel(stream, phase.kind === "question" && phase.step.kind === "speaking");
  const audioFailedAt = useMemo(() => new Set(state.audioFailures.filter((f) => f.cue === "question").map((f) => f.index)), [state.audioFailures]);

  const begin = () => {
    if (lock) return; // locked: Start is not shown, and nothing may start the microphone
    start();
    if (retryOfId) track("retry_started", { taskId: task.id, attemptId: retryOfId });
    track("recording_started", { taskId: task.id, properties: { isRetry: Boolean(retryOfId) } });
  };

  // Inside the full mock the part starts by itself, as if its Start had just been tapped (the mock's own Start tap
  // unlocked the sound). A timer, so a development double-mount starts it once.
  const beginRef = useRef(begin);
  useEffect(() => {
    beginRef.current = begin;
  });
  const isEmbedded = embedded !== null;
  useEffect(() => {
    if (!isEmbedded) return;
    const timer = setTimeout(() => beginRef.current(), 0);
    return () => clearTimeout(timer);
  }, [isEmbedded]);

  // An unsent answer warns before the page is left.
  const unsent = phase.kind === "question" || (phase.kind === "finished" && upload?.kind !== "sending" && !isMock);

  useEffect(() => {
    if (upload?.kind !== "failed") return;
    const resend = () => void send();
    window.addEventListener("online", resend);
    return () => window.removeEventListener("online", resend);
  }, [upload, send]);

  const failure = phase.kind === "failed" ? (MIC_STATE[phase.reason as SequenceFailure] ?? "recorder_failed") : null;
  useEffect(() => {
    if (failure) track("microphone_permission_denied", { taskId: task.id, properties: { reason: failure } });
  }, [failure, task.id, track]);

  if (phase.kind === "idle" || phase.kind === "failed") {
    return (
      <Part1BriefCard
        task={task}
        goal={goal}
        onStart={begin}
        onDropGoal={goal ? onDropGoal : undefined}
        ready={ready}
        microphone={
          lock ? (
            <RecordingLockedState lock={lock} paidPart={paidPart} lessonsHref={lessonsMapHref(task)} mock={isMock} signInNext={`/practice/speaking/${encodeURIComponent(task.id)}`} />
          ) : goalLoading ? <RetryGoalLoading /> : failure ? <MicrophoneState kind={failure} onRetry={onRestart} /> : undefined
        }
      />
    );
  }

  if (phase.kind === "finished") {
    if (upload?.kind === "failed" && saved) {
      return (
        <div className="space-y-4">
          <InlineNotice title="Javobingiz yuborilmadi.">Yozuvingiz saqlanib turibdi.</InlineNotice>
          <UploadFailedCard
            message={upload.message}
            recording={saved}
            onRetry={() => void send()}
            onReRecord={onRestart}
          />
        </div>
      );
    }
    return <Part1SendingCard task={task} />;
  }

  if (phase.kind === "intro") return <Part1IntroCard task={task} text={sequence.intro?.text ?? ""} />;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(19rem,0.8fr)_minmax(0,1fr)] lg:items-start">
      {unsent && !embedded && <LeaveGuard />}
      <Part1QuestionCard
        task={task}
        index={phase.index}
        step={phase.step}
        remainingMs={remainingMs}
        level={level}
        audioFailed={audioFailedAt.has(phase.index)}
        goal={goal}
        recorderState={recorderState}
      />
      <PicturesCard task={task} />
    </div>
  );
}
