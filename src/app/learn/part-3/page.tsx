import type { Metadata } from "next";
import { connection } from "next/server";
import { examFromDays } from "@/content/lesson-flow";
import type { LessonProgress } from "@/domain/lessons/progress";
import { FEATURE_FLAGS } from "@/config/features";
import { AppShell } from "@/features/shell/AppShell";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";
import { LessonsMap } from "@/features/lesson-flow/LessonsMap";
import { FOCUS_PARAM } from "@/features/explain/href";
import { assertServerConfigured } from "@/server/config/boot-check";
import { findCurrentUserId } from "@/server/identity/current-user";
import { introExamFor } from "@/server/lesson-flow/intro-exam";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";

export const metadata: Metadata = { title: "Part 3 darslari" };

/*
 * The Part 3 lessons map (from the Darslar tab): lessons 0–6 as done / current / next, from the same lesson progress as
 * Part 2's. Lesson 0 is left out for the 1-day plan (the exam is today or tomorrow) and for a student already past it.
 * `?mock=1`: every link keeps mock mode and nothing is read on the server; `?days=0|1` shows the 1-day plan.
 */
export default async function Part3MapPage(props: PageProps<"/learn/part-3">) {
  const query = await props.searchParams;
  const mock = isMockQuery(query);
  let owner = "demo";
  let server: LessonProgress | undefined;
  let kind: string = "none";
  if (mock) {
    const days = Array.isArray(query.days) ? query.days[0] : query.days;
    if (days !== undefined && Number.isInteger(Number(days)) && Number(days) >= 0) kind = examFromDays(Number(days)).kind;
  } else {
    await connection();
    assertServerConfigured();
    const userId = await findCurrentUserId();
    owner = userId ?? "anon";
    if (userId) server = await readLessonProgress(userId);
    kind = (await introExamFor(userId)).kind;
  }
  const focus = Array.isArray(query[FOCUS_PARAM]) ? query[FOCUS_PARAM][0] : query[FOCUS_PARAM];
  return (
    <AppShell flags={FEATURE_FLAGS} account={mock ? "mock" : "real"} activeHref="/lessons" back={{ href: mockLink("/lessons", mock), label: "Darslar", testId: "map-back" }}>
      <LessonsMap owner={owner} demo={mock} part={3} oneDay={kind === "tomorrow" || kind === "today"} server={server} focus={focus ?? null} />
    </AppShell>
  );
}
