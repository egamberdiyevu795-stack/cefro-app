import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { listAllSpeakingTasks } from "@/content/speaking";
import { attemptOfSession } from "@/domain/voice-chat";
import { VOICE_COPY } from "@/content/copy/voice";
import { VoiceChat } from "@/features/voice-chat/VoiceChat";
import { assertServerConfigured } from "@/server/config/boot-check";
import { findCurrentUserId } from "@/server/identity/current-user";
import { HttpError } from "@/server/errors";
import { DEMO_MOCK_ID } from "@/features/mock-result/links";
import { coachFor } from "@/server/voice-chat/coach";
import { canTalkToCefro } from "@/server/voice-chat/access";

export const metadata: Metadata = { title: VOICE_COPY.title, robots: { index: false } };

/**
 * Cefro bilan suhbat (owner, 23 Dec): a page of the ordinary student app, opened from Home and Mashq. Not found for anyone who
 * may not use it yet. The questions are Part 2's own topics, without the "answer the three questions" line: this is a talk.
 * `?mock=<id>`: the coach goes over that mock (`demo-mock`: a made-up one, to try it), or with `answer-<attemptId>` one part
 * practised on its own.
 */
export default async function TalkPage({ searchParams }: PageProps<"/practice/talk">) {
  await connection();
  assertServerConfigured();
  const userId = await findCurrentUserId();
  if (!userId || !(await canTalkToCefro(userId))) notFound();
  const { mock } = await searchParams;
  if (typeof mock === "string") {
    const coach = await coachFor(userId, mock).catch((error: unknown) => {
      if (error instanceof HttpError && error.status < 500) return null; // someone else's, unknown, or not scored yet
      throw error;
    });
    if (!coach) notFound();
    const answer = attemptOfSession(mock);
    const back = mock === DEMO_MOCK_ID ? "/practice" : answer !== null ? `/result/${encodeURIComponent(answer)}` : `/practice/mock/${encodeURIComponent(mock)}`;
    return <VoiceChat key={mock} questions={[]} coach={coach.screen} backHref={back} />;
  }
  const questions = listAllSpeakingTasks()
    .filter((task) => task.part === 2)
    .map((task) => task.question.replace(/\s*Answer the three questions below\.?\s*$/i, ""));
  return <VoiceChat questions={questions} backHref="/practice" />;
}
