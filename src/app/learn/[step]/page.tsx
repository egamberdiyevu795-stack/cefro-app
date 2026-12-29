import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { LESSON_FLOWS, examFromDays, getLessonFlow, type IntroContext, type IntroExam } from "@/content/lesson-flow";
import { skipsPart11Intro } from "@/content/lesson-flow/part1-1-pieces";
import { skipsPart12Intro } from "@/content/lesson-flow/part1-2-pieces";
import { introExamFor } from "@/server/lesson-flow/intro-exam";
import { readPart2Start } from "@/server/lesson-flow/part2-start";
import { getSpeakingTask } from "@/content/speaking";
import { LADDER } from "@/domain/part2/ladder";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";
import { LessonPlayer, type PinnedTasks } from "@/features/lesson-flow/LessonPlayer";
import { assertServerConfigured } from "@/server/config/boot-check";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";
import { findCurrentUserId, isSignedIn } from "@/server/identity/current-user";
import { FROM_RESULT_PARAM, partLessonsHref, partOfStep } from "@/features/explain/href";
import { hasSeenIntro } from "@/server/lesson-flow/intro-seen";
import { LESSON_4, LESSON_4A, LESSON_4B } from "@/domain/lessons/lesson-4-halves";
import { PART11_LESSON7_START } from "@/content/lesson-flow/part1-1-lesson-7";
import { PART12_LESSON7_START } from "@/content/lesson-flow/part1-2-lesson-7";
import { dayPlanInMock, dayPlanOn, lesson7AiOn } from "@/server/access/access-store";
import { lesson7IsOnlyFree, lesson7PartOfStep, lesson7State as lesson7StateFor } from "@/server/access/lesson7";
import { PART3_LESSON7_START } from "@/content/lesson-flow/part3-lesson-6";
import { SPEAKING_INTRO_STEP } from "@/content/lesson-flow/speaking-intro";
import { startRecommendationFor } from "@/server/lesson-flow/start-recommendation";
import { ALWAYS_OPEN_LESSONS } from "@/domain/plan";
import { lessonsLocked } from "@/server/access/plan";
import { telegramGateHref, telegramRequiredFor } from "@/server/access/telegram-gate";

export function generateStaticParams() {
  return LESSON_FLOWS.map((flow) => ({ step: flow.step }));
}

export async function generateMetadata(props: PageProps<"/learn/[step]">): Promise<Metadata> {
  const { step } = await props.params;
  const flow = getLessonFlow(step);
  return { title: flow?.title ?? "CEFRO qanday o’rgatadi" };
}

type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * What the intro fills in: the student's saved exam date (the dashboard's "Imtihoningiz qachon?"). The intro says nothing
 * about a part or a score, so nothing else is read.
 *
 * Demo mode (`?mock=1`) shows a made-up date: `?days=7|1|0|none|past` (default: not set, the 14-day plan; any other whole number of days works).
 */
async function introContext(query: Query, mock: boolean, userId: string | null): Promise<IntroContext> {
  if (mock) {
    const days = one(query.days);
    // No `?days=`: the exam date is not set (the 14-day plan). Every other case only through `?days=`.
    const exam: IntroExam =
      days === undefined || days === "none"
        ? { kind: "none" }
        : days === "past"
          ? { kind: "passed" }
          : Number.isInteger(Number(days)) && Number(days) >= 0
            ? examFromDays(Number(days))
            : { kind: "none" };
    return { exam };
  }
  return { exam: await introExamFor(userId) };
}

/** Where the one-time intro goes when it is finished: the lesson that sent the student to it (`?next=/learn/<step>`), else its own default. */
function introNext(query: Query): string {
  const next = one(query.next);
  const step = next?.startsWith("/learn/") ? next.slice("/learn/".length) : undefined;
  return step && step !== "intro" && getLessonFlow(step) && !step.startsWith("shortcut:") ? `/learn/${step}` : (getLessonFlow("intro")?.next.href ?? "/learn/part-2-lesson-0");
}

/**
 * Where a lesson's ✕ goes when there is no page to step back to: the lesson list of the lesson's own part. The one-time intro
 * has no part of its own, so it uses the lesson that sent the student to it (26 Dec: it always opened Part 2's list).
 */
function exitHrefOf(step: string, query: Query): string {
  // Umid, 28 Dec: a visitor may be in the app without an account, so ✕ on the first lesson opens Home for everyone.
  if (step === SPEAKING_INTRO_STEP) return "/dashboard";
  const part = partOfStep(step === "intro" ? (one(query.next) ?? "").replace("/learn/", "") : step);
  return part ? partLessonsHref(part) : "/lessons";
}

/** Mock mode keeps a made-up exam date (`?days=`) on the way to another lesson. */
function withDays(href: string, query: Query, mock: boolean): string {
  const days = one(query.days);
  return mock && days !== undefined ? `${href}?days=${encodeURIComponent(days)}` : href;
}

/** What lessons 2–4 saved for the student: the five START details and grade/hours/university. */
async function savedPart2(userId: string | null) {
  if (!userId) return undefined;
  const saved = await readPart2Start(userId);
  return { details: saved.details ?? undefined, extras: saved.extras };
}

/** Lessons that read or save the student's details: 2 (the five START details), 3a and 4 (grade, hours, university), and every later one that needs them. */
const PART2_SAVING = new Set(["part-2-lesson-2", "part-2-lesson-3a", "part-2-lesson-3b", "part-2-lesson-4", "part-2-lesson-5", "part-2-lesson-bridge", "part-2-lesson-6"]);

/*
 * The lesson chat (Version 2 teaching mode), slice 1: /learn/intro (the one-time CEFRO intro), /learn/part-2-lesson-0,
 * /learn/part-2-lesson-1, and slice 2: /learn/part-2-lesson-2 (BOSHI), and /learn/part-2-lesson-3a, -3b (O’RTASI), -4 (OXIRI) and -5 (3-SAVOL). Static lesson text. The only thing stored is "intro finished" (per student), which sends a
 * student who has not seen the intro to it first. `?mock=1` keeps every link in mock mode and stores nothing.
 */
export default async function LearnPage(props: PageProps<"/learn/[step]">) {
  const [{ step }, query] = await Promise.all([props.params, props.searchParams]);
  // Lesson 4 of Part 1.1 is two lessons since 21 Dec: an old link (a bot message, an open tab) goes to the student's half.
  if (step === LESSON_4) {
    if (!isMockQuery(query)) await connection();
    const reader = isMockQuery(query) ? null : await findCurrentUserId();
    const done = reader ? (await readLessonProgress(reader)).done : {};
    redirect(mockLink(`/learn/${done[LESSON_4A] && !done[LESSON_4B] ? LESSON_4B : LESSON_4A}`, isMockQuery(query)));
  }
  const flow = getLessonFlow(step);
  // A shortcut's practice screens only run inside the result's sheet, never as a lesson page of their own.
  if (!flow || step.startsWith("shortcut:")) notFound();
  const mock = isMockQuery(query);
  let userId: string | null = null;
  if (!mock) {
    await connection();
    assertServerConfigured();
    userId = await findCurrentUserId();
    // The one-time intro runs before the student's first lesson; once finished it never comes first again (the intro
    // page itself stays open: "How CEFRO works"). Mock mode shows every page directly.
    // "Speakingga tanishtiruv" (how the exam is scored) is the first lesson and needs nothing before it. The intro comes
    // back to the lesson that was opened (`?next=`), not always to Part 2.
    // A student sent here by a result (`?natija=1`, LessonsMap) goes straight to the lesson: they already know CEFRO (Umid, 26 Dec).
    if (flow.step !== "intro" && flow.step !== SPEAKING_INTRO_STEP && one(query[FROM_RESULT_PARAM]) !== "1") {
      if (!userId || !(await hasSeenIntro(userId))) redirect(`/learn/intro?next=${encodeURIComponent(`/learn/${flow.step}`)}`);
    }
    // Telegram first (owner, 13 Dec): after the open intro lessons, a visitor signs in and an email account links Telegram.
    if (await telegramRequiredFor(userId, flow.step)) redirect(telegramGateHref(flow.step));
    // The 10 free days are over and no plan runs (owner, 11 Dec): the plan screen, with why. The intro lessons stay open.
    if (!ALWAYS_OPEN_LESSONS.has(flow.step) && (await lessonsLocked(userId))) redirect("/pricing?sabab=darslar");
  }
  // The reads below depend only on who is asking, not on each other: start them together (each is a round trip to the
  // database, and one after another they kept a phone on mobile data waiting before the lesson could show).
  const [intro, serverProgress, startRecommended, signedIn, dayPlan] = await Promise.all([
    introContext(query, mock, userId),
    userId ? readLessonProgress(userId) : undefined,
    // Speakingga tanishtiruv: the part the student's latest mock recommends (tagged on the last screen; never blocks the lesson).
    flow.step === SPEAKING_INTRO_STEP && userId ? startRecommendationFor(userId) : undefined,
    // Only the intro asks (visitors may do it without an account); its ✕ goes Home, or to the landing page for a visitor.
    mock || flow.step !== SPEAKING_INTRO_STEP ? true : isSignedIn(),
    // The daily plan (Admin → New users, 27 Dec): a lesson that finishes a day shows tomorrow's day.
    mock ? dayPlanInMock(query.reja) : dayPlanOn(),
  ]);
  // Part 3 lesson 0 (the welcome) is for the student with time to spare: the 1-day plan goes straight to lesson 1.
  const oneDay = intro.exam.kind === "tomorrow" || intro.exam.kind === "today";
  if (flow.step === "part-3-lesson-0" && oneDay) redirect(mockLink(withDays("/learn/part-3-lesson-1", query, mock), mock));
  // Part 1.2 lesson 0 is shown once: skipped for 1-day plans and returning students (and then no ‹ back to it).
  const part12 = flow.step.startsWith("part-1-2-");
  const skipIntro = part12 && skipsPart12Intro(intro.exam, serverProgress);
  if (flow.step === "part-1-2-lesson-0" && skipIntro) redirect(mockLink(withDays("/learn/part-1-2-lesson-1", query, mock), mock));
  // Part 1.1 lesson 0 is the same: shown once, skipped for 1-day plans and returning students.
  const skipIntro11 = flow.step.startsWith("part-1-1-") && skipsPart11Intro(intro.exam, serverProgress);
  if (flow.step === "part-1-1-lesson-0" && skipIntro11) redirect(mockLink(withDays("/learn/part-1-1-lesson-1", query, mock), mock));

  // Part 1.1 / 1.2 lesson 7: with the owner's switch on for this student, its last button opens the real scored practice.
  // Part 1.2 lesson 7 (9 Dec) is no longer a test-group switch: every student gets one free scored test once the Part 1.2
  // lessons are finished (server/access/lesson7.ts), and the page says why when it cannot be scored this time.
  // 14 Dec (owner): the last lesson of Part 2 (9-dars) and Part 3 (6-dars) give the same one free scored test.
  const lesson7Part = lesson7PartOfStep(flow.step);
  // 11 Dec (owner): Part 1.1 lesson 7 too gives every student one free scored test; the per-student switch still opens it.
  const lesson7State = lesson7Part && !mock ? await lesson7StateFor(lesson7Part, userId, serverProgress) : undefined;
  const lesson7Ai = lesson7State === "ai" || (flow.step === "part-1-1-lesson-7" && !mock && (await lesson7AiOn(userId)));
  const lesson7PaidNext = lesson7State === "ai" && lesson7Part && userId ? await lesson7IsOnlyFree(userId, lesson7Part) : false;
  // Part 2's test card depends on the student's lesson 6 (in the browser): its lesson flow gives the link (`finishHref`).
  const LESSON7_START: Partial<Record<string, string>> = { "1.1": PART11_LESSON7_START, "1.2": PART12_LESSON7_START, "3": PART3_LESSON7_START };
  const lesson7Start = lesson7Part ? LESSON7_START[lesson7Part] : undefined;
  const nextHref = lesson7Ai && lesson7Start ? lesson7Start : flow.step === "intro" ? introNext(query) : flow.next.href;

  const tasks: PinnedTasks = {};
  for (const screen of flow.screens) {
    // A card chosen in the browser (lesson 8: one not practised in lesson 6) may be any of the Part 2 cards.
    const ids = screen.pinnedFor ? LADDER.map((c) => c.taskId) : screen.pinned ? [screen.pinned.taskId] : [];
    for (const id of ids) {
      const task = getSpeakingTask(id);
      if (task) tasks[id] = { title: task.title, prompts: task.prompts };
    }
  }

  // Lessons 2–5 open with what the student saved earlier (real mode); the demo starts empty.
  const saved = !mock && PART2_SAVING.has(flow.step) ? await savedPart2(userId) : undefined;


  return (
    <LessonPlayer
      step={flow.step}
      owner={mock ? "demo" : (userId ?? "anon")}
      serverProgress={serverProgress}
      intro={intro}
      tasks={tasks}
      nextHref={mockLink(nextHref, mock)}
      lesson7Ai={lesson7Ai}
      lesson7State={lesson7Ai ? "ai" : lesson7State === "off" ? undefined : lesson7State}
      lesson7PaidNext={lesson7PaidNext}
      startRecommended={startRecommended ?? undefined}
      signedIn={signedIn}
      exitHref={mockLink(exitHrefOf(flow.step, query), mock)}
      initialDetails={saved?.details}
      initialExtras={saved?.extras}
      recordDetails={!mock && PART2_SAVING.has(flow.step)}
      demo={mock}
      recordIntro={!mock && flow.step === "intro"}
      smallHref={flow.next.small ? mockLink(flow.next.small.href, mock) : undefined}
      dayPlan={dayPlan}
    />
  );
}
