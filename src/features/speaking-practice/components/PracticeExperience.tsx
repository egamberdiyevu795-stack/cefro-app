"use client";

import { LeaveGuard } from "@/features/shell/LeaveGuard";
import { openInPlace } from "@/features/shell/nav-trail";
import { lessonsMapHref } from "@/features/lessons/part-map";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { DemoLabel } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import type { RecordingLock } from "@/domain/consent";
import type { AttemptSummary, AttemptView } from "@/domain/speaking/attempt";
import type { PublicSpeakingTask } from "@/domain/speaking/task";
import { ScoringResult } from "@/features/result/sections";
import { useAudioLevel } from "../hooks/useAudioLevel";
import { useAudioRecorder, type Recording } from "../hooks/useAudioRecorder";
import { useDeadline } from "../hooks/useDeadline";
import { setAnalyticsSession, track as trackEvent } from "../lib/analytics";
import { ApiError, fetchAttempt, fetchTaskAttempts, startSession, submitRecording } from "../lib/api-client";
import { initialPracticeState, practiceReducer, type PracticeState } from "../lib/practice-machine";
import { playChime, primeChime, releaseChime } from "../lib/chime";
import { CuePlayer, DEFAULT_CUE_TIMEOUTS } from "../lib/cue-player";
import { PART2_INTRO } from "@/content/speaking/part-intro-audio";
import { part2QuestionAudioPath } from "@/content/speaking/part2-question-audio";
import { initialRetryGoalLoad, pendingRequest, RETRY_GOAL_TIMEOUT_MS, retryGoalLoadReducer } from "../lib/retry-goal-load";
import { demoScoringHref, isEarlyFinish, mockScoringHref, retryGoalOf, scoringStep, type MockAttemptKey } from "../lib/practice-flow";
import type { EmbeddedPart } from "../lib/mock-embed";
import {
  AttemptsCard,
  BriefCard,
  InlineNotice,
  MicrophoneCard,
  MicrophoneState,
  NothingRecordedCard,
  PartIntroCard,
  PracticeLayout,
  PreparationCard,
  QuestionsReadingCard,
  RecordingCard,
  RecordingLockedState,
  RetryGoalLoading,
  RetryGoalUnavailable,
  QuestionsHiddenCard,
  TaskCard,
  UploadFailedCard,
} from "./screens";

function newClientAttemptId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Older browsers / non-secure contexts: a v4 UUID from getRandomValues.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * The B2 Part 2 practice loop: brief → the spoken introduction on its own screen, then the chime (as in the exam) →
 * the examiner reads the task line and its three questions aloud, with the task on screen → prepare (one minute) → chime → record (two minutes; a chime again when time is up) → (Finish) upload, then the attempt's own result page
 * (/result/[id]: Scoring…, result, retry, comparison). A retry comes back here with ?retry=<id>.
 *
 * This component wires state, side effects and analytics together; the screens it renders are presentational
 * (screens.tsx, on the design system).
 *
 * Mock mode (`mock`, from ?mock=1): the real recorder runs, but nothing is sent: no session, history or analytics,
 * and Finish opens the result page's mock "Baholanmoqda…" (then the mock result) instead of uploading.
 */
export function PracticeExperience({
  task,
  mock = null,
  initialRetryOf = null,
  retryAttemptId = null,
  lock = null,
  paidPart = null,
  embedded = null,
  lesson = null,
}: {
  /** Opened from Part 2 lesson 8 (the retest): the result page compares with the entry test. "7": the last lesson's free scored test. */
  lesson?: "8" | "7" | null;
  /**
   * Inside the full mock: the part starts by itself (no brief), hands its recording to the mock's runner instead of
   * uploading it, and opens no session, history or result of its own. Everything else is this page's flow, unchanged.
   */
  embedded?: EmbeddedPart | null;
  /**
   * Pilot consent: why this caller may not record (null: they may). Decided on the server (CONSENT_REQUIRED and the
   * account's consent); the upload and scoring routes refuse on their own too. Locked: the brief shows the task and the
   * lock, no Check microphone and no Start preparation.
   */
  lock?: RecordingLock | null;
  /** "Part 3" when the lock is that part's price. */
  paidPart?: string | null;
  task: PublicSpeakingTask;
  /** Mock mode; `retry` is the saved run a mock retry comes from, `demoRetry` the demo result (features/demo). */
  mock?: { retry: MockAttemptKey | null; demoRetry?: string | null } | null;
  /** Open as a retry of this attempt (mock mode builds it from a saved run). */
  initialRetryOf?: AttemptView | null;
  /** Open as a retry of this attempt, loaded from the API (?retry=<id>, from "Shu maqsad bilan qayta urinish"). */
  retryAttemptId?: string | null;
}) {
  const [state, dispatch] = useReducer(
    practiceReducer,
    initialRetryOf,
    (retryOf): PracticeState => (retryOf ? practiceReducer(initialPracticeState, { type: "retryRequested", attempt: retryOf }) : initialPracticeState),
  );
  const { phase } = state;
  const router = useRouter();
  const isMock = mock !== null;
  // Mock mode sends nothing, analytics included (inside the full mock's mock mode too: `embedded.mock`).
  const sendsNothing = isMock || Boolean(embedded?.mock);
  const track: typeof trackEvent = useCallback((...args) => (sendsNothing ? undefined : trackEvent(...args)), [sendsNothing]);
  const recorder = useAudioRecorder();
  // The brief's buttons wait for the page's scripts (a tap before then did nothing).
  const ready = useHydrated();
  const level = useAudioLevel(recorder.stream, phase.kind === "recording");

  const [history, setHistory] = useState<AttemptSummary[]>([]);
  // Mock mode loads no history.
  const [historyLoading, setHistoryLoading] = useState(!sendsNothing && !embedded);
  const [pageError, setPageError] = useState<string | null>(null);
  const [earlyWarning, setEarlyWarning] = useState(false);
  // A retry opened by id (?retry=<id>) has no goal until its attempt has loaded. Until then the brief offers no
  // "Tayyorlanishni boshlash": starting early would begin a practice without the goal, and the late load used to reset the
  // screen back to the brief in the middle of preparation.
  // It must never stay loading: a failed or slow load offers "Qayta urinish" and "Maqsadsiz boshlash" (retry-goal-load.ts).
  const [goalLoad, dispatchGoalLoad] = useReducer(retryGoalLoadReducer, Boolean(retryAttemptId) && !initialRetryOf, initialRetryGoalLoad);
  const goalRequest = pendingRequest(goalLoad);

  const taskId = task.id;
  const retryOfId = state.retryOf?.id ?? null;

  // ── History ──────────────────────────────────────────────────────
  // Refresh after an attempt settles. Failures are ignored: the flow works without history.
  const loadHistory = useCallback(async () => {
    if (sendsNothing) return;
    try {
      setHistory((await fetchTaskAttempts(taskId)).attempts);
    } catch {
      // Non-critical.
    }
  }, [taskId, sendsNothing]);

  // One practice session per visit, issued by the server. If it cannot be created the practice flow
  // still works: the server then creates a session when the recording is submitted.
  const sessionIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (sendsNothing || embedded) return;
    let cancelled = false;
    setAnalyticsSession(null);
    startSession()
      .then(({ sessionId }) => {
        if (cancelled) return;
        sessionIdRef.current = sessionId;
        setAnalyticsSession(sessionId);
      })
      .catch(() => undefined);
    return () => {
      // The session is not cleared on leaving: the result page of this visit (/result/[id]) still belongs to it.
      cancelled = true;
      sessionIdRef.current = null;
    };
  }, [taskId, sendsNothing, embedded]);

  useEffect(() => {
    // `locked`: the screen opened on a lock (no answer can be recorded), so "opened" is not read as "ready to record".
    track("practice_opened", { taskId, properties: { locked: lock ?? "none" } });
    if (sendsNothing || embedded) return;
    let cancelled = false;
    fetchTaskAttempts(taskId)
      .then(({ attempts }) => !cancelled && setHistory(attempts))
      .catch(() => undefined)
      .finally(() => !cancelled && setHistoryLoading(false));
    return () => {
      cancelled = true;
    };
    // The lock is fixed for the page (from the server): reading it here does not re-run the visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, sendsNothing, embedded, track]);

  // Opened from "Shu maqsad bilan qayta urinish" (?retry=<id>): load that attempt, then show the brief with its goal. Each
  // request has a number; when the student tries again or starts without the goal, the older request is ignored
  // (this effect's cleanup). A slow request keeps the same number, so it is not cancelled when the message shows.
  useEffect(() => {
    if (!retryAttemptId || goalRequest === null) return;
    let cancelled = false;
    const timer = setTimeout(() => dispatchGoalLoad({ type: "timedOut", request: goalRequest }), RETRY_GOAL_TIMEOUT_MS);
    fetchAttempt(retryAttemptId)
      .then(({ attempt }) => {
        if (cancelled) return;
        if (attempt.evaluation) dispatch({ type: "retryRequested", attempt });
        dispatchGoalLoad({ type: "loaded", request: goalRequest });
      })
      .catch(() => !cancelled && dispatchGoalLoad({ type: "failed", request: goalRequest }))
      .finally(() => clearTimeout(timer));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [retryAttemptId, goalRequest]);

  // ── Introduction, preparation & recording ────────────────────────
  // The part's spoken introduction plays in an audio element created inside the Start tap (so the browser allows it).
  const cuePlayerRef = useRef<CuePlayer | null>(null);
  const unmountedRef = useRef(false);
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      cuePlayerRef.current?.stop();
      releaseChime();
    };
  }, []);
  const phaseRef = useRef(phase.kind);
  useEffect(() => {
    phaseRef.current = phase.kind;
  });

  const startPreparation = useCallback(async () => {
    if (lock) return; // locked: the button is not shown, and nothing may start the microphone
    setPageError(null);
    primeChime(); // inside the click, so the chime is allowed after the introduction and when preparation runs out
    cuePlayerRef.current?.stop();
    // The introduction and the read-out questions are longer than a Part 1 question: a longer watchdog.
    const player = new CuePlayer(embedded?.audio ?? new Audio(), { ...DEFAULT_CUE_TIMEOUTS, maxMs: 60_000 });
    cuePlayerRef.current = player;
    const spoken = player.play(PART2_INTRO.audio);
    const ready = await recorder.requestMicrophone();
    if (!ready) {
      player.stop();
      track("microphone_permission_denied", { taskId });
      return;
    }
    dispatch({ type: "introStarted" });
    if (retryOfId) track("retry_started", { taskId, attemptId: retryOfId });
    // The introduction, then the chime ("Start speaking when you hear this sound"), then the minute starts. A missing or
    // blocked file never stops the part: its text is on screen and the chime follows.
    const result = await spoken;
    if (unmountedRef.current || (!result.ok && result.reason === "superseded")) return;
    if (!result.ok) track("question_audio_failed", { taskId, properties: { cue: "intro", reason: result.reason } });
    await playChime();
    if (unmountedRef.current || phaseRef.current !== "intro") return;
    // Then the examiner reads the questions (the task is on screen); the minute starts only when the reading ends. A
    // missing or blocked file never stops the part either: the questions are on screen and the minute starts.
    dispatch({ type: "questionsStarted" });
    phaseRef.current = "questions";
    const read = await player.play(part2QuestionAudioPath(task));
    if (unmountedRef.current || (!read.ok && read.reason === "superseded") || phaseRef.current !== "questions") return;
    if (!read.ok) track("question_audio_failed", { taskId, properties: { cue: "questions", reason: read.reason } });
    dispatch({ type: "preparationStarted", now: Date.now(), preparationMs: task.preparationSeconds * 1000 });
    track("preparation_started", { taskId, properties: { isRetry: Boolean(retryOfId) } });
  }, [lock, recorder, task, taskId, retryOfId, track, embedded]);

  // Inside the full mock the part starts by itself, as if its Start had just been tapped (the mock's own Start tap
  // unlocked the sound). A timer, so a development double-mount starts it once.
  const startRef = useRef(startPreparation);
  useEffect(() => {
    startRef.current = startPreparation;
  });
  const isEmbedded = embedded !== null;
  useEffect(() => {
    if (!isEmbedded) return;
    const timer = setTimeout(() => void startRef.current(), 0);
    return () => clearTimeout(timer);
  }, [isEmbedded]);

  // The start-of-speaking chime (whether preparation ran out or was skipped), then recording: the chime is not recorded.
  const startingRef = useRef(false);
  const startRecording = useCallback(
    async (preparationSkipped: boolean) => {
      if (startingRef.current) return;
      startingRef.current = true;
      track("preparation_completed", { taskId, properties: { skipped: preparationSkipped } });
      await playChime();
      startingRef.current = false;
      if (!recorder.start()) return;
      dispatch({ type: "recordingStarted", now: Date.now(), speakingMs: task.speakingSeconds * 1000 });
      track("recording_started", { taskId, properties: { isRetry: Boolean(retryOfId) } });
    },
    [recorder, task.speakingSeconds, taskId, retryOfId, track],
  );

  // Finish sends the answer straight away (no listen-back step): the next screen is "Baholanmoqda…".
  const submitRef = useRef<(recording?: Recording) => Promise<void>>(async () => undefined);
  const finishingRef = useRef(false);
  const finishRecording = useCallback(
    async (reason: "student" | "time_limit") => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      setEarlyWarning(false);
      const recording = await recorder.stop();
      // Time is up: the chime again, after the recorder stopped (as in the exam).
      if (reason === "time_limit") await playChime();
      finishingRef.current = false;
      dispatch({ type: "recordingStopped" });
      if (!recording) return; // "Your recording didn't save"
      track("recording_completed", {
        taskId,
        properties: { durationMs: Math.round(recording.durationMs), reason, mimeType: recording.mimeType },
      });
      if (embedded) {
        // Inside the full mock: the runner uploads it (or, in mock mode, drops it) while the next part begins.
        recorder.releaseStream();
        embedded.onRecorded({ blob: recording.blob, durationMs: recording.durationMs, mimeType: recording.mimeType });
        return;
      }
      if (mock) {
        // Mock mode: nothing is uploaded. The microphone goes off and the mock "Baholanmoqda…" takes over.
        recorder.discard();
        recorder.releaseStream();
        // A retry of a saved run (the /result prototype) gets the saved runs' retry result; everything else this task's
        // own demo result (a retry of a demo result is judged against its goal).
        const retryOf = state.retryOf;
        openInPlace(
          router,
          retryOf && mock.retry ? mockScoringHref(mock.retry) : demoScoringHref(taskId, retryOf && mock.demoRetry ? mock.demoRetry : null, lesson),
        );
        return;
      }
      void submitRef.current(recording);
    },
    [recorder, taskId, track, mock, router, state.retryOf, embedded, lesson],
  );

  // "Tugatish" very early asks first; the recording keeps running while the warning is open.
  const requestFinish = useCallback(
    (remaining: number) => {
      if (isEarlyFinish(task.speakingSeconds * 1000 - remaining, task.speakingSeconds)) setEarlyWarning(true);
      else void finishRecording("student");
    },
    [finishRecording, task.speakingSeconds],
  );

  const reRecord = useCallback(async () => {
    setEarlyWarning(false);
    track("recording_discarded", { taskId });
    recorder.discard();
    const ready = await recorder.requestMicrophone();
    if (!ready) return;
    await playChime();
    if (recorder.start()) {
      dispatch({ type: "recordingStarted", now: Date.now(), speakingMs: task.speakingSeconds * 1000 });
      track("recording_started", { taskId, properties: { isRetry: Boolean(retryOfId), reRecord: true } });
    }
  }, [recorder, task.speakingSeconds, taskId, retryOfId, track]);

  const deadline = phase.kind === "preparing" || phase.kind === "recording" ? phase.endsAt : null;
  const remainingMs = useDeadline(deadline, () => {
    setEarlyWarning(false);
    if (phase.kind === "preparing") void startRecording(false);
    else if (phase.kind === "recording") void finishRecording("time_limit");
  });

  // ── Submission ───────────────────────────────────────────────────
  // One idempotency key per recording: resending the same audio (automatic retries, "Qayta yuborib ko’rish")
  // can never create a second attempt or count against the limits twice.
  const uploadKeyRef = useRef<{ blob: Blob; id: string } | null>(null);
  const submittingRef = useRef(false);
  const submit = useCallback(async (given?: Recording) => {
    // Right after Finish the recorder's state has not re-rendered yet, so the recording is passed in.
    const recording = given ?? recorder.recording;
    if (!recording || submittingRef.current) return;
    if (uploadKeyRef.current?.blob !== recording.blob) {
      uploadKeyRef.current = { blob: recording.blob, id: newClientAttemptId() };
    }
    submittingRef.current = true;
    dispatch({ type: "uploadStarted" });
    try {
      const { attempt } = await submitRecording({
        taskId,
        sessionId: sessionIdRef.current,
        audio: recording.blob,
        durationMs: recording.durationMs,
        previousAttemptId: retryOfId,
        clientAttemptId: uploadKeyRef.current.id,
        lesson,
      });
      dispatch({ type: "uploadSucceeded", attempt });
      recorder.discard();
      recorder.releaseStream(); // turn the microphone off while reading feedback
      // Scoring…, then the result, at the attempt's own address: a reload or a link reopens it.
      openInPlace(router, `/result/${encodeURIComponent(attempt.id)}${lesson ? `?lesson=${lesson}` : ""}`);
    } catch (error) {
      const message = error instanceof ApiError ? error.userMessage : "Javobingizni yuborishda xato yuz berdi.";
      track("upload_failed", { taskId, properties: { code: error instanceof ApiError ? error.code : "unknown" } });
      dispatch({ type: "uploadFailed", message });
    } finally {
      submittingRef.current = false;
    }
  }, [recorder, taskId, retryOfId, track, router, lesson]);
  useEffect(() => {
    submitRef.current = submit;
  }, [submit]);

  // An upload that failed because the device went offline is sent again as soon as it is back online.
  useEffect(() => {
    if (phase.kind !== "uploadFailed") return;
    const resend = () => void submit();
    window.addEventListener("online", resend);
    return () => window.removeEventListener("online", resend);
  }, [phase.kind, submit]);

  const backToBrief = useCallback(() => {
    cuePlayerRef.current?.stop();
    releaseChime();
    dispatch({ type: "backToBrief" });
    void loadHistory();
  }, [loadHistory]);

  // ── Page-level behaviour ─────────────────────────────────────────
  const hasUnsentRecording = ["recording", "review", "uploading", "uploadFailed"].includes(phase.kind);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [phase.kind]);

  // ── Render ───────────────────────────────────────────────────────
  const micError = recorder.status === "error" ? recorder.error : null;
  const goal = retryGoalOf(state.retryOf);
  const taskCard = (questionsFirst: boolean) => <TaskCard task={task} questionsFirst={questionsFirst} />;
  const retryMicrophone = () => {
    recorder.discard();
    if (phase.kind === "brief" || phase.kind === "retryBrief") void startPreparation();
    else backToBrief();
  };

  // A microphone problem after the brief replaces the step card (its "Qayta urinish" goes back to the brief).
  if (micError && ["intro", "questions", "preparing", "recording", "review"].includes(phase.kind)) {
    return (
      <PracticeLayout task={taskCard(true)} step={<MicrophoneCard kind={micError} onRetry={retryMicrophone} />} />
    );
  }

  const scoring = (status: AttemptView["status"] | null) => (
    <ScoringResult
      state={{
        kind: "scoring",
        task,
        step: scoringStep(status),
        transcript: null,
        durationMs: recorder.recording?.durationMs ?? (phase.kind === "processing" ? state.attempts[phase.attemptId]?.recordingDurationMs ?? 0 : 0),
        goal: goal?.objective ?? null,
      }}
    />
  );

  let content: React.ReactNode;
  switch (phase.kind) {
    case "brief":
    case "retryBrief": {
      const isRetry = phase.kind === "retryBrief" && state.retryOf !== null;
      const microphone = lock ? (
        <RecordingLockedState lock={lock} paidPart={paidPart} lessonsHref={lessonsMapHref(task)} mock={isMock} signInNext={`/practice/speaking/${encodeURIComponent(task.id)}`} />
      ) : goalLoad.kind === "loading" ? (
          <RetryGoalLoading />
        ) : goalLoad.kind === "failed" || goalLoad.kind === "slow" ? (
          <RetryGoalUnavailable
            reason={goalLoad.kind}
            onTryAgain={() => dispatchGoalLoad({ type: "tryAgain" })}
            onStartWithoutGoal={() => {
              dispatchGoalLoad({ type: "startWithoutGoal" });
              void startPreparation();
            }}
          />
        ) : recorder.status === "requesting" ? (
          <MicrophoneState kind="asking" onRetry={retryMicrophone} />
        ) : micError ? (
          <MicrophoneState kind={micError} onRetry={retryMicrophone} />
        ) : undefined;
      content = (
        <PracticeLayout
          task={
            phase.kind === "retryBrief" || retryAttemptId ? (
              taskCard(false)
            ) : (
              <QuestionsHiddenCard
                title={`${task.prompts.length} ta savolingiz boshlaganingizda chiqadi`}
                body="Imtihondagidek: savollarni eshitasiz va rasmni ko’rasiz, keyin tayyorlanish uchun bir daqiqa bor. Tayyor bo’lganingizda boshlang."
              />
            )
          }
          step={
            <BriefCard
              task={task}
              goal={isRetry ? goal : null}
              onStart={startPreparation}
              onDropGoal={isRetry ? backToBrief : undefined}
              microphone={microphone}
              ready={ready}
            />
          }
          below={
            !isRetry && !historyLoading && <AttemptsCard attempts={history} />
          }
        />
      );
      break;
    }
    case "intro":
      content = (
        <PartIntroCard
          part="Part 2"
          text={PART2_INTRO.text}
          goal={goal}
          testId="part2-intro"
          note="Signaldan keyin savollarni eshitasiz. Keyin bir daqiqalik tayyorlanish o’zi boshlanadi."
        />
      );
      break;
    case "questions":
      content = <PracticeLayout task={taskCard(true)} step={<QuestionsReadingCard goal={goal} />} />;
      break;
    case "preparing":
      content = (
        <PracticeLayout
          task={taskCard(true)}
          step={<PreparationCard task={task} remainingMs={remainingMs} goal={goal} onSkip={() => void startRecording(true)} />}
        />
      );
      break;
    case "recording":
      content = (
        <PracticeLayout
          task={taskCard(true)}
          step={
            <RecordingCard
              task={task}
              remainingMs={remainingMs}
              level={level}
              goal={goal}
              earlyWarning={earlyWarning}
              onFinish={() => requestFinish(remainingMs)}
              onKeepSpeaking={() => setEarlyWarning(false)}
              onFinishAnyway={() => void finishRecording("student")}
            />
          }
        />
      );
      break;
    case "review":
      // Finish sends the answer at once; this shows only while it is being handed over, or when no audio came back.
      content = recorder.recording ? (
        scoring(null)
      ) : (
        <PracticeLayout task={taskCard(true)} step={<NothingRecordedCard onRecordAgain={reRecord} />} />
      );
      break;
    case "uploading":
      content = scoring(null);
      break;
    case "uploadFailed":
      content = (
        <UploadFailedCard message={phase.message} recording={recorder.recording} onRetry={() => void submit()} onReRecord={reRecord} />
      );
      break;
    case "processing":
    case "result":
    case "comparison":
      // The answer is sent: its result has its own address (/result/[id]), which the page is now opening.
      content = scoring(null);
      break;
  }

  return (
    <div className="space-y-4">
      {hasUnsentRecording && !embedded && <LeaveGuard />}
      {/* Mock mode scores nothing (Finish opens the demo result); a mock retry's goal comes from a saved demo run. */}
      {isMock && <DemoLabel variant="mode" className="bg-card" />}
      {pageError && <InlineNotice title="Nimadir xato ketdi.">{pageError}</InlineNotice>}
      {content}
    </div>
  );
}
