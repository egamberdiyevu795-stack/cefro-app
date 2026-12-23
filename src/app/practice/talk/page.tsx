import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { listAllSpeakingTasks } from "@/content/speaking";
import { VOICE_COPY } from "@/content/copy/voice";
import { VoiceChat } from "@/features/voice-chat/VoiceChat";
import { assertServerConfigured } from "@/server/config/boot-check";
import { findCurrentUserId } from "@/server/identity/current-user";
import { canTalkToCefro } from "@/server/voice-chat/access";

export const metadata: Metadata = { title: VOICE_COPY.title, robots: { index: false } };

/**
 * Cefro bilan suhbat (owner, 23 Dec): a page of the ordinary student app, opened from Home and Mashq. Not found for anyone who
 * may not use it yet. The questions are Part 2's own topics, without the "answer the three questions" line: this is a talk.
 */
export default async function TalkPage() {
  await connection();
  assertServerConfigured();
  if (!(await canTalkToCefro(await findCurrentUserId()))) notFound();
  const questions = listAllSpeakingTasks()
    .filter((task) => task.part === 2)
    .map((task) => task.question.replace(/\s*Answer the three questions below\.?\s*$/i, ""));
  return <VoiceChat questions={questions} backHref="/practice" />;
}
