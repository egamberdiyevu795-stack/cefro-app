import type { Metadata } from "next";
import { connection } from "next/server";
import { FEATURE_FLAGS } from "@/config/features";
import { CARDS } from "@/domain/part2/answer";
import { getSpeakingTask } from "@/content/speaking";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";
import { Part2Course } from "@/features/part2/Part2Course";
import type { TaskInfo } from "@/features/part2/types";
import { AppShell } from "@/features/shell/AppShell";
import { assertServerConfigured } from "@/server/config/boot-check";

export const metadata: Metadata = { title: "Part 2 lessons" };

/*
 * CEFRO v2, Part 2 teaching mode: lessons 0–8 ("Part 2 lessons" in the v2 plan). Static content, no database and no
 * Gemini: the lessons are prepared in advance. Round peeks, retries and timings are logged through the analytics events.
 * `?mock=1` (mock mode) skips the configuration check, like the other lesson pages.
 */
export default async function Part2LessonsPage(props: PageProps<"/lessons/part2">) {
  const query = await props.searchParams;
  const mock = isMockQuery(query);
  if (!mock) {
    await connection();
    assertServerConfigured();
  }
  const tasks: Record<string, TaskInfo> = {};
  for (const card of CARDS) {
    const task = getSpeakingTask(card.taskId);
    if (task) tasks[card.taskId] = { id: task.id, title: task.title, prompts: task.prompts };
  }
  void mockLink;
  return (
    <AppShell flags={FEATURE_FLAGS} account={mock ? "mock" : "real"} back={false} activeHref="/lessons">
      <Part2Course tasks={tasks} />
    </AppShell>
  );
}
