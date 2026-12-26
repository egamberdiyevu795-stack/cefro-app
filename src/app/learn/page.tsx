import type { Metadata } from "next";
import { connection } from "next/server";
import { FEATURE_FLAGS } from "@/config/features";
import { AppShell } from "@/features/shell/AppShell";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";
import { Part1Index } from "@/features/lessons/Part1Index";
import { LessonsMap } from "@/features/lesson-flow/LessonsMap";
import { FOCUS_PARAM } from "@/features/explain/href";
import { assertServerConfigured } from "@/server/config/boot-check";
import { findCurrentUserId } from "@/server/identity/current-user";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";
import type { LessonProgress } from "@/domain/lessons/progress";

export const metadata: Metadata = { title: "Darslar" };

/*
 * "Darslar": the lessons map (from the dashboard and from a lesson's ✕). Part 2 lessons 0–8 (or with `?part=1.2` Part 1.2
 * lessons 0–6) as done / current / next,
 * from this browser's lesson progress (features/lesson-flow/progress.ts), kept per student. `?mock=1` keeps every link
 * in mock mode and reads nothing on the server.
 */
export default async function LessonsMapPage(props: PageProps<"/learn">) {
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
  // `?part=1.2`: the Part 1.2 lessons map (a Part 1.2 lesson's ✕ comes back here).
  // `?part=1.1`: the Part 1.1 lessons map (reachable by URL only until Part 1 is opened in the Darslar tab).
  const wanted = Array.isArray(query.part) ? query.part[0] : query.part;
  const back = { href: mockLink("/lessons", mock), label: "Darslar" };
  if (wanted === "1") {
    return (
      <AppShell flags={FEATURE_FLAGS} account={mock ? "mock" : "real"} activeHref="/lessons" back={{ ...back, testId: "part1-back" }}>
        <Part1Index owner={owner} server={server} demo={mock} part11Href={mockLink("/learn?part=1.1", mock)} part12Href={mockLink("/learn?part=1.2", mock)} />
      </AppShell>
    );
  }
  const part = wanted === "1.2" ? "1.2" : wanted === "1.1" ? "1.1" : 2;
  const focus = Array.isArray(query[FOCUS_PARAM]) ? query[FOCUS_PARAM][0] : query[FOCUS_PARAM];
  return (
    <AppShell flags={FEATURE_FLAGS} account={mock ? "mock" : "real"} activeHref="/lessons" back={{ ...(part === 2 ? back : { href: mockLink("/learn?part=1", mock), label: "Part 1" }), testId: "map-back" }}>
      <LessonsMap owner={owner} demo={mock} server={server} part={part} focus={focus ?? null} />
    </AppShell>
  );
}
