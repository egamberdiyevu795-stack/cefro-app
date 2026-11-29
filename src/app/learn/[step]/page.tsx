import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { LESSON_FLOWS, getLessonFlow, type IntroContext, type PartKey, type PartResult } from "@/content/lesson-flow";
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

/** A made-up test result, for the demo (`?mock=1`) only. */
const DEMO_RESULTS: PartResult[] = [
  { part: "1.1", level: "B1" },
  { part: "1.2", level: "B1" },
  { part: "2", level: "A2" },
  { part: "3", level: "B1" },
];

/**
 * What the intro fills in. Real mode: the student's weakest part is Part 2 (the only part that is open), and there is no
 * exam date here yet, so the plan is the 14-day one; the four results are shown only when they are known (demo data
 * only). Demo mode may be steered with `?days=7|none` and `?weak=1.1|1.2|2|3`.
 */
function introContext(query: Query, mock: boolean): IntroContext {
  if (!mock) return { weakest: "2", results: [], daysToExam: null, minutesPerDay: 25 };
  const weak = one(query.weak);
  const weakest: PartKey = weak === "1.1" || weak === "1.2" || weak === "3" ? weak : "2";
  const days = one(query.days);
  const parsed = days === undefined ? 7 : days === "none" ? null : Number(days);
  const daysToExam = parsed === null || (Number.isInteger(parsed) && parsed > 0) ? parsed : 7;
  return { weakest, results: DEMO_RESULTS, daysToExam, minutesPerDay: 25 };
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
      intro={introContext(query, mock)}
      tasks={tasks}
      nextHref={mockLink(flow.next.href, mock)}
      exitHref={mockLink("/dashboard", mock)}
      recordIntro={!mock && flow.step === "intro"}
      smallHref={flow.next.small ? mockLink(flow.next.small.href, mock) : undefined}
    />
  );
}
