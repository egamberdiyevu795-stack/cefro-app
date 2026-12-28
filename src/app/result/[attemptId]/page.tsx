import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { connection } from "next/server";
import { FEATURE_FLAGS } from "@/config/features";
import { getSpeakingTask } from "@/content/speaking";
import { getArgumentTask } from "@/content/speaking/part3";
import { toPublicArgumentTask } from "@/domain/speaking/argument-task";
import type { AttemptView } from "@/domain/speaking/attempt";
import { toPublicTask } from "@/domain/speaking/task";
import { Part3AttemptResult } from "@/features/part3/Part3AttemptResult";
import { AttemptResult } from "@/features/result/AttemptResult";
import { answerSession } from "@/domain/voice-chat";
import { VoiceChatCard } from "@/features/voice-chat/VoiceChatCard";
import { canTalkToCefro } from "@/server/voice-chat/access";
import { isMockRetry } from "@/domain/credits";
import { lesson7AiOn, practiceNoteFor, retryNoteFor } from "@/server/access/access-store";
import { examPartOf } from "@/domain/speaking/exam-part";
import { pickEarliestScored } from "@/features/result/lesson7";
import { findAttempt } from "@/server/attempts/attempt-repository";
import { resultBack } from "@/features/result/back-link";
import { AppShell } from "@/features/shell/AppShell";
import { ResultExtras } from "./ResultExtras";
import { fullMockSessionIdOfAttempt, listAttemptsForUser } from "@/server/attempts/attempt-repository";
import { isMockQuery } from "@/features/demo/demo-mode";
import { explainV2For, quickWinsFor } from "@/server/explain/flag";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";
import { getAttemptViewForUser } from "@/server/attempts/attempt-service";
import { assertServerConfigured } from "@/server/config/boot-check";
import { HttpError } from "@/server/errors";
import { getSpeakingRubric } from "@/server/evaluation/rubrics";
import { getArgumentRubric } from "@/server/evaluation/rubrics/q8";
import { findCurrentUserId } from "@/server/identity/current-user";
import { teacherLevelOfOwnAttempt } from "@/server/teacher/student-view";

export const metadata: Metadata = { title: "Natijangiz" };

/** The caller's own attempt, or null: missing, malformed and other people's attempts all look the same (404). */
async function ownAttempt(userId: string, attemptId: string): Promise<AttemptView | null> {
  try {
    return await getAttemptViewForUser(userId, attemptId);
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error; // e.g. the database is unreachable: the error screen, not "not found"
  }
}

/*
 * One attempt's result at its own address, so a reload or a link reopens it. Only its owner (the signed-in account,
 * or the browser's anonymous identity) can open it; anyone else gets the not-found screen (404), exactly as the API
 * answers. The ownership check is the API's own (`getAttemptViewForUser`).
 */
export default async function AttemptResultPage(props: PageProps<"/result/[attemptId]">) {
  await connection();
  assertServerConfigured();
  const [{ attemptId }, query] = await Promise.all([props.params, props.searchParams]);

  const userId = await findCurrentUserId();
  const attempt = userId ? await ownAttempt(userId, attemptId) : null;
  if (!userId || !attempt) notFound();
  const previous = attempt.previousAttemptId ? await ownAttempt(userId, attempt.previousAttemptId) : null;
  // The lesson rule needs the student's finished lessons; the quick-wins switch shows what it finds (docs/quick-wins.md).
  const lessonsDone = (await readLessonProgress(userId)).done;
  const quickWins = await quickWinsFor({ mock: isMockQuery(query ?? {}) });
  const coach = (await canTalkToCefro(userId)) ? <VoiceChatCard mockId={answerSession(attempt.id)} /> : null;
  // The header's back link: History if that is where the student came from, else the mock this part belongs to.
  const back = resultBack({ referer: (await headers()).get("referer"), mockId: await fullMockSessionIdOfAttempt(userId, attempt.id) });

  // Part 3 (balanced argument) has its own result page; the attempt, owner check and polling are the same.
  const argumentTask = getArgumentTask(attempt.taskId);
  const bandLabelsOf = (bands: readonly { band: number; label: string }[]) => bands.map(({ band, label }) => ({ band, label }));
  if (argumentTask) {
    const labels = bandLabelsOf(getArgumentRubric(argumentTask).config.bands);
    const teacher = await teacherLevelOfOwnAttempt(attempt.id, labels);
    return (
      <AppShell flags={FEATURE_FLAGS} account="real" back={back}>
        <Part3AttemptResult
          initial={attempt}
          previous={previous}
          task={toPublicArgumentTask(argumentTask)}
          bandLabels={labels}
          yourTeacher={teacher?.level ?? null}
          explain={await explainV2For({ mock: isMockQuery(query ?? {}) })}
          quickWins={quickWins}
          lessonsDone={lessonsDone}
          coach={coach}
        />
        <ResultExtras userId={userId} attempt={attempt} />
      </AppShell>
    );
  }

  const speakingTask = getSpeakingTask(attempt.taskId);
  if (!speakingTask) notFound();
  // Coming from lesson 8 (the retest): the student's first scored Part 2 attempt is the entry test to compare with.
  const retest = query.lesson === "8" && speakingTask.part === 2 ? { entry: await entryAttempt(userId, attempt.id, attempt.createdAt, (r) => r.part === 2) } : null;
  // Coming from Part 1.1 / 1.2 lesson 7 (only where the owner switched it on): compare with the earliest scored attempt of the same part.
  const examPart = examPartOf(speakingTask);
  const lesson7 =
    // Part 1.2's lesson 7 is open to everyone (one free scored test, lesson 7 decides on the server); Part 1.1's needs the switch.
    query.lesson === "7" && (examPart === "1.2" || (examPart === "1.1" && (await lesson7AiOn(userId))))
      ? { part: examPart, entry: await entryAttempt(userId, attempt.id, attempt.createdAt, (r) => examPartOf(r) === examPart), owner: userId }
      : null;
  const labels = bandLabelsOf(getSpeakingRubric(speakingTask).config.bands);
  const teacher = await teacherLevelOfOwnAttempt(attempt.id, labels);
  // A mock answer (or a retry of one) is retried with the retry balance: its note goes next to the retry button.
  const paidWith = (await findAttempt(attempt.id))?.paidWith ?? ((await fullMockSessionIdOfAttempt(userId, attempt.id)) ? "mock" : null);
  const retryNote = isMockRetry(paidWith) ? await retryNoteFor(userId) : examPart ? await practiceNoteFor(userId, examPart) : null;

  return (
    <AppShell flags={FEATURE_FLAGS} account="real" back={back}>
      <AttemptResult
        initial={attempt}
        previous={previous}
        task={toPublicTask(speakingTask)}
        bandLabels={labels}
        yourTeacher={teacher?.level ?? null}
        retest={retest}
        lesson7={lesson7}
        retryNote={retryNote}
        explain={await explainV2For({ mock: isMockQuery(query ?? {}) })}
        quickWins={quickWins}
        lessonsDone={lessonsDone}
        coach={coach}
      />
      <ResultExtras userId={userId} attempt={attempt} />
    </AppShell>
  );
}

/** The student's earliest scored attempt of the same part (`samePart`), other than `exceptId`; null when there is none. */
async function entryAttempt(userId: string, exceptId: string, before: string, samePart: (row: { part: number; level: string }) => boolean): Promise<AttemptView | null> {
  const first = pickEarliestScored(await listAttemptsForUser(userId), exceptId, before, samePart); // rows newest first
  return first ? ownAttempt(userId, first.attempt.id) : null;
}
