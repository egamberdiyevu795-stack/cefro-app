"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { isMultilevel } from "@/domain/evaluation/stored";
import { IN_PROGRESS_STATUSES, type AttemptView } from "@/domain/speaking/attempt";
import type { PublicSpeakingTask } from "@/domain/speaking/task";
import { NoticeCard } from "@/features/speaking-practice/components/screens";
import { useAttemptPolling } from "@/features/speaking-practice/hooks/useAttemptPolling";
import { track } from "@/features/speaking-practice/lib/analytics";
import { ApiError, restartProcessing } from "@/features/speaking-practice/lib/api-client";
import { shouldAutoRestart } from "@/features/speaking-practice/lib/failure-messages";
import { isEvaluated, practiceHref, type EvaluatedAttempt } from "@/features/speaking-practice/lib/practice-flow";
import { lessonForResult, lessonHref } from "@/features/lessons/choose";
import { ComparisonResult, type ComparedAttempt } from "./comparison";
import { attemptAudioUrl, resultSourceFromAttempt } from "./from-attempt";
import { Lesson7Card } from "./lesson-cards";
import { lesson7FixLesson, lesson7Outcome, type Lesson7Part } from "./lesson7";
import { FailedResult, NotScoredResult, ScoredResult, ScoringResult } from "./sections";
import { resultPageState, type BandLabel } from "./view-model";

/**
 * One attempt's result at its own address (/result/[attemptId]): Scoring… while it is processed (polled), then the
 * result page, the "couldn't score" or failure screen, and the retry comparison. The server already checked that the
 * caller owns the attempt and passes it in; this component keeps it up to date.
 *
 * Processing that failed for a temporary reason is restarted once by itself, as before; "Qayta urinish" restarts it on
 * request. Retry and record again go back to the practice page (a retry carries this attempt: ?retry=<id>).
 */
export function AttemptResult({
  initial,
  previous,
  task,
  bandLabels,
  yourTeacher = null,
  retest = null,
  lesson7 = null,
  retryNote = null,
  explain = false,
  quickWins = false,
  lessonsDone,
  coach = null,
}: {
  /** Under a scored answer's result card: the way to the AI coach, for those who may use it. */
  coach?: React.ReactNode;
  /** EXPLAIN_V2 (server/explain/flag.ts): show "Nega X, Y emas?" instead of the generic fix. */
  explain?: boolean;
  /** QUICK_WINS (server/explain/flag.ts): quick wins and the lesson rule's lessons (docs/quick-wins.md). */
  quickWins?: boolean;
  /** The student's finished lesson steps, for the lesson rule. */
  lessonsDone?: Readonly<Record<string, unknown>>;
  /**
   * Coming from Part 1.1 / 1.2 lesson 7 (?lesson=7, only where the owner switched it on): the earliest scored attempt of this
   * part to compare with (null: there is none). Absent when the page was not opened from lesson 7.
   */
  lesson7?: { part: Lesson7Part; entry: AttemptView | null; owner?: string | null } | null;
  /** Next to "Shu maqsad bilan qayta urinish" on a mock answer: the retries left; null: nothing shown. */
  retryNote?: string | null;
  /**
   * Coming from lesson 8 (?lesson=8): the student's first (entry) Part 2 test, to compare with; null when there is none
   * (then the page shows no comparison link). Absent when the page was not opened from lesson 8.
   */
  retest?: { entry: AttemptView | null } | null;
  /** The level the student's teacher gave this answer ("B2"), shown beside CEFRO's band; null when not rated. */
  yourTeacher?: string | null;
  initial: AttemptView;
  /** The attempt this one retries, when it is one (for "Band 2 → 3", the goal and the comparison). */
  previous: AttemptView | null;
  task: PublicSpeakingTask;
  bandLabels: readonly BandLabel[];
}) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(initial);
  const [comparing, setComparing] = useState<"previous" | "entry" | null>(null);
  const [isRestarting, setIsRestarting] = useState(false);
  const [restartError, setRestartError] = useState<string | null>(null);
  const [pollKey, setPollKey] = useState(0);
  const autoRestarted = useRef(false);

  // The page checks the attempt once through the API when it opens (the server's copy may already be a moment old),
  // then keeps polling while it is processed. Only an attempt that was still in progress when the page opened is
  // restarted by itself: opening an old failed attempt never re-runs scoring on its own.
  const mayAutoRestart = useRef(IN_PROGRESS_STATUSES.includes(initial.status) && !initial.isStalled);
  const polling = useAttemptPolling(
    attempt.id,
    (settled) => {
      // A temporary provider hiccup or a stalled run gets one silent retry from the saved recording.
      if (mayAutoRestart.current && shouldAutoRestart(settled) && !autoRestarted.current) {
        autoRestarted.current = true;
        restartProcessing(settled.id)
          .then(({ attempt: restarted }) => {
            setAttempt(restarted);
            setPollKey((k) => k + 1);
          })
          .catch(() => setAttempt(settled));
        return;
      }
      setAttempt(settled);
    },
    pollKey,
  );

  const restart = useCallback(async () => {
    setIsRestarting(true);
    setRestartError(null);
    try {
      const { attempt: restarted } = await restartProcessing(attempt.id);
      setAttempt(restarted);
      setPollKey((k) => k + 1);
    } catch (error) {
      setRestartError(error instanceof ApiError ? error.userMessage : "Birozdan keyin qayta urinib ko’ring.");
    } finally {
      setIsRestarting(false);
    }
  }, [attempt.id]);

  // The same events the practice page used to send when it showed the feedback.
  const viewed = useRef<string | null>(null);
  useEffect(() => {
    if (!isEvaluated(attempt) || viewed.current === attempt.id) return;
    viewed.current = attempt.id;
    const result = attempt.evaluation.result;
    track("feedback_viewed", {
      taskId: task.id,
      attemptId: attempt.id,
      properties: { attemptNumber: attempt.attemptNumber, band: isMultilevel(result) ? result.scoring.band : null },
    });
  }, [attempt, task.id]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [comparing, attempt.status]);

  // Lesson 7: "Qayta urinish" is the same test again (the same set), not a goal retry of this answer.
  const retryWithGoal = () => router.push(practiceHref(task.id, lesson7 ? { lesson: 7 } : { retry: attempt.id }));
  // Record again: a retry stays a retry of the attempt it came from (same goal).
  const recordAgain = practiceHref(task.id, attempt.previousAttemptId ? { retry: attempt.previousAttemptId } : {});

  if (polling.lost) {
    return (
      <NoticeCard title="Bu javob topilmadi" action={{ label: "Yangi javob yozib olish", onClick: () => router.push(recordAgain) }}>
        Yozuvingiz yuborilgan, lekin biz uni endi topa olmayapmiz, shuning uchun natijasini ko’rsatib bo’lmaydi. Bu boshqa oynada hisobga kirib-chiqqaningizda bo’lishi mumkin. Javobingizni qayta yozib oling.
      </NoticeCard>
    );
  }

  const entryAttempt = retest?.entry ?? lesson7?.entry ?? null;
  const comparedWith = comparing === "entry" ? entryAttempt : previous;
  if (comparing && comparedWith && isEvaluated(comparedWith) && isEvaluated(attempt)) {
    const before = compared(comparedWith);
    const after = compared(attempt);
    if (before && after) {
      return (
        <ComparisonResult
          before={before}
          after={after}
          taskTitle={task.title}
          onRetry={retryWithGoal}
          onBack={() => setComparing(null)}
          labels={comparing === "entry" ? { before: "Birinchi test", after: "Qayta test", heading: "Darslardan oldin va keyin" } : undefined}
        />
      );
    }
  }

  const source = resultSourceFromAttempt(attempt, { task, bandLabels, previous, lessonsDone });
  if (!source) {
    return (
      <NoticeCard title="Bu urinish eski usulda baholangan" action={{ label: "Bu topshiriqni mashq qilish", onClick: () => router.push(practiceHref(task.id)) }}>
        Unda Part {task.part} balli yo’q, shuning uchun uni yangi natija sahifasida ko’rsatib bo’lmaydi. Ball olish uchun yangi javob yozib oling.
      </NoticeCard>
    );
  }
  const view = resultPageState(source);
  const audio = {
    src: attemptAudioUrl(attempt.id),
    durationMs: attempt.recordingDurationMs,
    deletedAt: attempt.audio?.deletedAt ?? null,
    deletesAt: attempt.audio?.deletesAt ?? null,
  };
  const goal = previous?.evaluation?.result.retry_focus[0]?.objective ?? null;

  switch (view.kind) {
    case "scoring": {
      const live = polling.attempt ?? attempt;
      return (
        <ScoringResult
          notice={
            polling.connectionError
              ? "Javobingizni tekshirishda muammo bor. Urinishda davom etamiz."
              : polling.isSlow
                ? "Bu odatdagidan uzoqroq davom etyapti. Yozuvingiz saqlangan."
                : null
          }
          state={{ ...view, step: live.status === "evaluating" ? "scoring" : live.status === "transcribing" ? "transcribing" : "saved", transcript: live.transcript?.text ?? view.transcript, goal }}
        />
      );
    }
    case "scored": {
      const lesson = source.evaluation && !lesson7 ? lessonForResult(source.evaluation.result) : null;
      let lesson7Link: { href: string; title: string } | null = null;
      let lesson7Card: React.ReactNode = null;
      if (lesson7) {
        const now = isEvaluated(attempt) ? compared(attempt) : null;
        const first = lesson7.entry && isEvaluated(lesson7.entry) ? compared(lesson7.entry) : null;
        const band = (c: ComparedAttempt | null) => (c ? { band: c.result.scoring.band, max: c.result.scoring.band_max } : null);
        const outcome = lesson7Outcome(band(first), band(now), !!lesson7.entry);
        if (outcome.kind !== "better" && now) {
          const fixLesson = lesson7FixLesson(lesson7.part, now.result.scoring.biggest_fix);
          lesson7Link = { href: `/learn/${fixLesson.step}`, title: fixLesson.title };
        }
        lesson7Card = (
          <Lesson7Card
            outcome={outcome}
            part={lesson7.part}
            owner={lesson7.owner ?? null}
            score={now ? `${now.result.scoring.band} / ${now.result.scoring.band_max}` : null}
            onCompare={
              first && now && lesson7.entry && lesson7.entry.id !== attempt.id
                ? () => {
                    setComparing("entry");
                    track("comparison_viewed", { taskId: task.id, attemptId: attempt.id, properties: { previousAttemptId: lesson7.entry!.id, entry: true } });
                  }
                : null
            }
          />
        );
      }
      return (
        <ScoredResult
          explain={explain}
          quickWins={quickWins}
          view={view.view}
          task={task}
          yourTeacher={yourTeacher}
          audio={audio}
          retryHref={retryWithGoal}
          retryNote={retryNote}
          lesson7Card={lesson7Card}
          helpful={{ attemptId: attempt.id, initial: attempt.feedbackHelpful ?? null }}
          lesson={lesson7 ? lesson7Link : lesson ? { href: lessonHref(lesson, { attempt: attempt.id }), title: lesson.title } : null}
          retest={
            retest
              ? {
                  homeHref: "/dashboard",
                  onCompareEntry:
                    retest.entry && isEvaluated(retest.entry) && retest.entry.id !== attempt.id
                      ? () => {
                          setComparing("entry");
                          track("comparison_viewed", { taskId: task.id, attemptId: attempt.id, properties: { previousAttemptId: retest.entry!.id, entry: true } });
                        }
                      : null,
                }
              : null
          }
          onCompare={view.view.retry && previous && isEvaluated(previous) ? () => {
            setComparing("previous");
            track("comparison_viewed", { taskId: task.id, attemptId: attempt.id, properties: { previousAttemptId: previous.id } });
          } : null}
        >
          {coach}
        </ScoredResult>
      );
    }
    case "not_scored":
      return <NotScoredResult state={view} audio={audio} recordHref={recordAgain} />;
    case "failed":
      // After 30 days the recording is deleted: nothing is left to score again, so only "Qayta yozib olish".
      return (
        <FailedResult
          state={view}
          recordHref={recordAgain}
          onTryAgain={attempt.audio?.deletedAt ? undefined : () => void restart()}
          audio={audio}
          isRetrying={isRestarting}
          retryError={restartError}
        />
      );
  }
}

/** The comparison's input: a stored, multilevel-scored attempt. */
function compared(attempt: EvaluatedAttempt): ComparedAttempt | null {
  const result = attempt.evaluation.result;
  if (!isMultilevel(result)) return null;
  return {
    attemptNumber: attempt.attemptNumber,
    result,
    metrics: attempt.metrics,
    methodology: `${attempt.evaluation.meta.evaluatorVersion}|${attempt.evaluation.meta.rubricVersion}`,
    transcript: attempt.transcript.text,
  };
}
