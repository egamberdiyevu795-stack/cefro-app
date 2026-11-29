import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { LESSON_FLOWS, examFromDays, examPlan, getLessonFlow, type IntroContext, type IntroExam, type IntroTest, type PartKey, type PartResult } from "@/content/lesson-flow";
import { examDateState } from "@/domain/exam-date";
import { LEVEL_LABELS } from "@/domain/evaluation/multilevel/levels";
import { introTest } from "@/features/lesson-flow/intro-data";
import { listAttemptHistory } from "@/server/attempts/attempt-service";
import { levelTarget } from "@/server/dashboard/target";
import { readExamDate } from "@/server/exam-date/exam-date-store";
import { listMockHistory } from "@/server/sessions/mock-history";
import { getSpeakingTask } from "@/content/speaking";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";
import { LessonPlayer, type PinnedTasks } from "@/features/lesson-flow/LessonPlayer";
import { assertServerConfigured } from "@/server/config/boot-check";
import { findCurrentUserId } from "@/server/identity/current-user";
import { hasSeenIntro } from "@/server/lesson-flow/intro-seen";

export function generateStaticParams() {
  return LESSON_FLOWS.map((flow) => ({ step: flow.step }));
}

export async function generateMetadata(props: PageProps<"/learn/[step]">): Promise<Metadata> {
  const { step } = await props.params;
  const flow = getLessonFlow(step);
  return { title: flow?.title ?? "How CEFRO works" };
}

type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** A made-up full test result, for the demo (`?mock=1`) only. */
const DEMO_RESULTS: PartResult[] = [
  { part: "1.1", level: "A2" },
  { part: "1.2", level: "B1" },
  { part: "2", level: "B1" },
  { part: "3", level: "B1" },
];

/**
 * What the intro fills in, from the student's real data: their attempts and full mocks (`introTest`) and their exam date.
 * Nothing is shown that is not true for them: no test yet → screen 1 is skipped.
 *
 * Demo mode (`?mock=1`) shows made-up data and can be steered to see every version:
 * `?test=full|part2|none` (default full), `?weak=1.1|1.2|2|3` (full test), `?days=7|1|0|none|past`.
 */
async function introContext(query: Query, mock: boolean): Promise<IntroContext> {
  if (mock) {
    const kind = one(query.test);
    const weak = one(query.weak);
    const weakest: PartKey = weak === "1.1" || weak === "1.2" || weak === "3" ? weak : "2";
    const days = one(query.days);
    // 7 (default), 1 = tomorrow, 0 = today, none = not set, past = already passed; any other whole number of days.
    const exam: IntroExam =
      days === "none" ? { kind: "none" } : days === "past" ? { kind: "passed" } : examFromDays(days !== undefined && Number.isInteger(Number(days)) && Number(days) >= 0 ? Number(days) : 7);
    const test: IntroTest =
      kind === "none"
        ? { kind: "none" }
        : kind === "part2"
          ? { kind: "part2", level: "B1", target: LEVEL_LABELS[levelTarget()] }
          : { kind: "full", weakest, results: DEMO_RESULTS };
    return { test, exam };
  }
  const userId = await findCurrentUserId();
  const now = new Date();
  const [attempts, mocks, stored] = userId
    ? await Promise.all([listAttemptHistory(userId), listMockHistory(userId), readExamDate(userId)])
    : [[], [], { examDate: null, examDateSkippedAt: null }];
  return { test: introTest(attempts, mocks, LEVEL_LABELS[levelTarget()]), exam: examPlan(examDateState(stored, now)) };
}

/*
 * The lesson chat (Version 2 teaching mode), slice 1: /learn/intro (the one-time CEFRO intro), /learn/part-2-lesson-0
 * and /learn/part-2-lesson-1. Static lesson text. The only thing stored is "intro finished" (per student), which sends a
 * student who has not seen the intro to it first. `?mock=1` keeps every link in mock mode and stores nothing.
 */
export default async function LearnPage(props: PageProps<"/learn/[step]">) {
  const [{ step }, query] = await Promise.all([props.params, props.searchParams]);
  const flow = getLessonFlow(step);
  if (!flow) notFound();
  const mock = isMockQuery(query);
  if (!mock) {
    await connection();
    assertServerConfigured();
    // The one-time intro runs before the student's first lesson; once finished it never comes first again (the intro
    // page itself stays open: "How CEFRO works"). Mock mode shows every page directly.
    if (flow.step !== "intro") {
      const userId = await findCurrentUserId();
      if (!userId || !(await hasSeenIntro(userId))) redirect("/learn/intro");
    }
  }

  const tasks: PinnedTasks = {};
  for (const screen of flow.screens) {
    const id = screen.pinned?.taskId;
    const task = id ? getSpeakingTask(id) : undefined;
    if (id && task) tasks[id] = { title: task.title, prompts: task.prompts };
  }

  return (
    <LessonPlayer
      step={flow.step}
      intro={await introContext(query, mock)}
      tasks={tasks}
      nextHref={mockLink(flow.next.href, mock)}
      exitHref={mockLink("/dashboard", mock)}
      recordIntro={!mock && flow.step === "intro"}
      smallHref={flow.next.small ? mockLink(flow.next.small.href, mock) : undefined}
    />
  );
}
