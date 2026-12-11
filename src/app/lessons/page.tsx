import type { Metadata } from "next";
import { connection } from "next/server";
import { FEATURE_FLAGS } from "@/config/features";
import type { LessonProgress } from "@/domain/lessons/progress";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";
import { SpeakingCourse } from "@/features/lessons/SpeakingCourse";
import { AppShell } from "@/features/shell/AppShell";
import { assertServerConfigured } from "@/server/config/boot-check";
import { findCurrentUserId } from "@/server/identity/current-user";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";

export const metadata: Metadata = { title: "Darslar" };

/*
 * The Darslar tab: the speaking course part by part (features/lessons/SpeakingCourse). Part 1 opens its two lessons maps
 * (/learn?part=1.1 and /learn?part=1.2), Part 2 its own (/learn) and Part 3 (/learn/part-3), each with the student's progress; only the introduction is "Tez kunda".
 *
 * `?mock=1` (mock mode): the same page, every link keeps ?mock=1, nothing read on the server.
 */
export default async function LessonsPage(props: PageProps<"/lessons">) {
  const query = await props.searchParams;
  const mock = isMockQuery(query);
  let owner = "demo";
  let server: LessonProgress | undefined;
  if (!mock) {
    await connection();
    assertServerConfigured();
    const userId = await findCurrentUserId();
    owner = userId ?? "anon";
    if (userId) server = await readLessonProgress(userId);
  }
  return (
    <AppShell flags={FEATURE_FLAGS} account={mock ? "mock" : "real"} back={false} activeHref="/lessons">
      <SpeakingCourse introHref={mockLink("/learn/speaking-intro", mock)} part1Href={mockLink("/learn?part=1", mock)} part2Href={mockLink("/learn", mock)} part3Href={mockLink("/learn/part-3", mock)} owner={owner} demo={mock} server={server} />
    </AppShell>
  );
}
