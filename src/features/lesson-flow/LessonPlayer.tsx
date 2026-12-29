"use client";

import Link from "next/link";
import { LeaveDialog } from "@/features/shell/LeaveGuard";
import { backTarget, lastVisitTo, openInPlace, previousUrl } from "@/features/shell/nav-trail";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Card, DemoLabel, Icon, PillAction, PillButton, cx } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { shuffleFor, studentSeed } from "./shuffle";
import {
  LESSON_FLOWS,
  SHERBEK,
  getLessonFlow,
  type AnswerCheck,
  type ChoiceOption,
  type IntroContext,
  type Item,
  type LessonContext,
  type LessonFlow,
  type Pinned,
  type Screen,
} from "@/content/lesson-flow";
import { START_TOPIC, type ExtraDetails, type StartDetails } from "@/domain/part2/start-details";
import type { RoundStats } from "@/domain/part2/round-log";
import { logLesson, logRound } from "@/features/part2/log";
import { ChunkCard, FlipHelp, FullAnswerSheet, ListenButton, NotebookCard, SpeakFormula } from "./LessonChunks";
import { TeacherAvatar } from "./LessonHelp";
import { LessonDone } from "./LessonDone";
import { PartBar } from "./PartBar";
import { BridgeAttempt, BridgeMap, BridgeMapPeek, CheatSheet, FinalCompare, LadderText, PracticeView, PrepView, RoleForm, RulesView } from "./LessonLadder";
import { AnswerMap, RecordingCard, SkeletonCard, TaskCard } from "./Part3Pieces";
import { AnswerView, BuildView, CompareView, FlipView, MyAnswer, PrepMinute, ReasonsCard, ResultView, SayView } from "./Part3Speaking";
import { skeletonRound } from "@/content/lesson-flow/part3-skeleton";
import { PART3_RULES } from "@/content/lesson-flow/part3-rules";
import { DetailsForm, ExtrasForm, GapBox, StartCard, StartRound, TopicChip } from "./LessonStart";
import { clearLessonRetryResults, type LessonProgress } from "@/domain/lessons/progress";
import { growthEvent } from "@/features/growth/events";
import { DAY_PLAN_COPY } from "@/content/lesson-flow/day-plan";
import { LessonRating } from "@/features/growth/LessonRating";
import { LessonInvite } from "@/features/growth/LessonInvite";
import { DailyGoal } from "@/features/growth/DailyGoal";
import { DayEnd } from "./DayEnd";
import { invitesAfter } from "@/features/growth/lesson-invite";
import { markDone, readStore, saveLesson6Check, saveReliably, saveResume, saveScorePlan, saveStartPart, saveTyped, seedFromServer, setWordsOwner, watchPending } from "./progress";
import { keptExamRange } from "@/features/entry/exam-range";
import { isStartPart, UNKNOWN_START_PART, type ExamWhen, type StartPart } from "@/content/lesson-flow/speaking-intro";
import { ExamDatePick } from "./ExamDatePick";
import { ScorePlan } from "./ScorePlan";
import { DEFAULT_PLAN, planText } from "@/domain/speaking/score-plan";
import { coverageText } from "./coverage";
import { MUTE_KEY, playSound } from "./sounds";
import { PART11_MAP_PARTS, Part11View } from "./Part11Pieces";
import { MyAnswersSheet } from "./Part11Answers";
import { PART11_RULES } from "@/content/lesson-flow/part1-1-practice";
import { mockLink } from "@/features/demo/demo-mode";
import { speaksOn } from "@/content/lesson-flow/shared";
import { Part12AnswerMap, Part12View, PreloadPairs } from "./Part12Pieces";
import { part11Open } from "@/content/lesson-flow/part1-1-pieces";
import { part12Open } from "@/content/lesson-flow/part1-2-pieces";


/** Where the first lesson's last button goes (owner, 14 Dec): Home, where the chosen part's card is first. */
const AFTER_INTRO_HREF = "/dashboard";
/** In mock mode Home shows that card from `?boshlash=<part>` (nothing is saved). */
function afterIntroHref(demo: boolean, part: StartPart): string {
  return demo ? `${mockLink(AFTER_INTRO_HREF, true)}${part !== "unknown" ? `&boshlash=${part}` : `&boshlash=${UNKNOWN_START_PART}`}` : AFTER_INTRO_HREF;
}
/** Every lesson's step, for "is this the part's last lesson" (the invite under a finished lesson). */
const LESSON_STEPS = LESSON_FLOWS.map((f) => f.step);

/** The questions of a pinned card, passed from the server (the speaking tasks are not loaded in the browser). */
export type PinnedTasks = Record<string, { title: string; prompts: string[] }>;

const MUTE_EVENT = "cefro-lesson-mute";
const subscribeMute = (on: () => void) => {
  window.addEventListener(MUTE_EVENT, on);
  window.addEventListener("storage", on);
  return () => {
    window.removeEventListener(MUTE_EVENT, on);
    window.removeEventListener("storage", on);
  };
};
function readMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Saves what lessons 2–4 collect (details, grade/hours/university). Never stops the student and never
 * loses a save: on a slow or broken connection it waits in this browser and is sent again later (progress.ts).
 */
function saveToServer(body: { details: StartDetails } | { extras: ExtraDetails }): void {
  void saveReliably("/api/account/part2-start", body);
}

/** The key of the lesson's own entries in the browser history (one per screen: the phone's back button steps back). */
const HISTORY_KEY = "cefroLesson";
/** `depth`: how many entries of this lesson lie under this one, so ✕ can step over all of them at once. */
type HistoryMark = { step: string; index: number; depth?: number };
function historyMark(): HistoryMark | undefined {
  const state = window.history.state as Record<string, unknown> | null;
  const mark = state?.[HISTORY_KEY] as HistoryMark | undefined;
  return mark && typeof mark.index === "number" ? mark : undefined;
}
function markHistory(mark: HistoryMark, mode: "push" | "replace", url?: string): void {
  try {
    const now = historyMark();
    const depth = (now?.step === mark.step ? (now.depth ?? 0) : 0) + (mode === "push" ? 1 : 0);
    const state = { ...((window.history.state as Record<string, unknown> | null) ?? {}), [HISTORY_KEY]: { ...mark, depth } };
    if (mode === "push") window.history.pushState(state, "");
    else window.history.replaceState(state, "", url);
  } catch {
    // History not available: the ‹ button still works from the lesson's own state.
  }
}

/** The answer map's parts and where they sit in the 2 minutes (Boshi 0:15 · O’rtasi 1:10 · Oxiri 1:30 · 3-savol 2:00); sentence-case labels. */
const TRACKER = [
  { name: "Boshi", from: 0, to: 15 },
  { name: "O’rtasi", from: 15, to: 70 },
  { name: "Oxiri", from: 70, to: 90 },
  { name: "3-savol", from: 90, to: 120 },
] as const;
/** The answer bar is shown from lesson 2 (where the answer starts being built). */
const ANSWER_BAR_FROM = 2;
/** Above every choice question until the first pick (phone check 11 Dec: the options did not look tappable). */
const CHOICE_HINT = "Javobni tanlang 👇"; // DRAFT (Umid to approve)
/** The chip on a score ladder's goal row. */
const LADDER_GOAL = "Maqsad"; // DRAFT (Umid to approve)

/*
 * The lesson player. Lessons arrive as a chat: each line is a message bubble that appears one by one while the screen
 * scrolls to it. Top bar, progress, answer bar, pinned card, task cards and buttons are the app's own design language;
 * only the lesson sentences are bubbles.
 *
 * Moving around: ‹ (and the phone's back button) goes to the previous screen, on the first screen out of the
 * lesson; nothing done is lost, and a screen already done is shown whole, never asked again. ✕ mid-lesson asks first;
 * where the student was is kept in this browser (progress.ts), so reopening the lesson continues from the same screen.
 */
export function LessonPlayer({
  step,
  owner,
  intro,
  tasks,
  nextHref,
  exitHref,
  smallHref,
  recordIntro = false,
  recordDetails = false,
  initialDetails,
  initialExtras,
  serverProgress,
  demo = false,
  lesson7Ai = false,
  lesson7State,
  lesson7PaidNext,
  startRecommended,
  signedIn = true,
  embedded,
  dayPlan = false,
}: {
  /** The daily plan is on (Admin → New users, 27 Dec): a lesson that finishes a day shows that day's end and tomorrow's day. */
  dayPlan?: boolean;
  /**
   * A shortcut's practice sheet (features/shortcuts): the player runs inside the sheet, not as the page. It keeps no
   * progress and no history (fresh every time, Rule 1), ✕ and the last button close the sheet, and `onPractising` tells
   * the sheet when the student starts to record or say something, so it can grow to full height.
   */
  embedded?: { onClose: () => void; onPractising?: (practising: boolean) => void; closeLabel: string; exitLabel: string };
  /** Part 1.1 / 1.2 lesson 7: the owner switched "AI baholi 7-dars" on for this student. */
  lesson7Ai?: boolean;
  /** Part 1.2 lesson 7: the free scored test is open, used or over today's limit (decided on the server). */
  lesson7State?: "ai" | "used" | "limit" | "unavailable";
  /** After this free scored test, another AI check of the part costs money. */
  lesson7PaidNext?: boolean;
  /** Speakingga tanishtiruv: the part the student's latest mock recommends (tagged on the last screen). */
  startRecommended?: string;
  /** Speakingga tanishtiruv: false for a visitor with no account, who signs up (Telegram first) before the chosen lesson opens. */
  signedIn?: boolean;
  /** The lesson's URL step; the lesson itself (it holds functions) is read in the browser, not sent from the server. */
  step: string;
  /** Whose progress this is (the account id; "demo" in mock mode): progress is kept per student in this browser. */
  owner: string;
  intro: IntroContext;
  tasks: PinnedTasks;
  nextHref: string;
  /** ✕: the "Darslar" map. */
  exitHref: string;
  smallHref?: string;
  /** Real mode, intro only: finishing it is stored for the student, so the intro is not shown again. */
  recordIntro?: boolean;
  /** Real mode, lesson 2: the student's details are saved for later lessons. */
  recordDetails?: boolean;
  /** The details saved earlier (lesson 2.4 opens with them filled in). */
  initialDetails?: StartDetails;
  /** The grade, hours and university saved earlier (lessons 3 and 4 open with them filled in). */
  initialExtras?: ExtraDetails;
  /** Real mode: the student's progress as kept on the server (merged with this browser's when the lesson opens). */
  serverProgress?: LessonProgress;
  /** Mock mode: the demo label is shown on every screen (nothing here is sent or logged). */
  demo?: boolean;
}) {
  const flow = getLessonFlow(step) as LessonFlow;
  const router = useRouter();
  const hydrated = useHydrated();
  const [index, setIndex] = useState(0);
  // Screens the student has moved on from: going back to one shows it whole and asks for nothing again.
  const [completed, setCompleted] = useState<Record<string, true>>({});
  // False until this browser's saved progress has been read (the page renders the same on the server and here first).
  const [restored, setRestored] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [mistakes, setMistakes] = useState<Record<string, number>>({});
  const [details, setDetails] = useState<StartDetails>(initialDetails ?? {});
  const [extras, setExtras] = useState<ExtraDetails>(initialExtras ?? {});
  const [roundPeeks, setRoundPeeks] = useState<LessonContext["roundPeeks"]>({});
  // Lesson 6: how long each practice answer was (from the recording), and the Team card's role.
  const [practice, setPractice] = useState<Record<string, number>>({});
  const [role, setRole] = useState<string | undefined>(undefined);
  // Lessons 6 and 8: the free checks of each whole answer (this lesson), and what lesson 6 left for lesson 8 (this browser).
  const [checks, setChecks] = useState<Record<string, AnswerCheck>>({});
  const [lesson6, setLesson6] = useState<LessonContext["lesson6"]>(undefined);
  // Part 1.2: the answers of finished lessons (lesson 6 compares with lesson 4), from this browser.
  const [finishedAnswers, setFinishedAnswers] = useState<LessonContext["finished"]>(undefined);
  // Lesson 4's stored result (this browser), for lesson 6's side-by-side comparison.
  const [lesson4, setLesson4] = useState<string | undefined>(undefined);
  // Totals of the lesson for the "lesson done" log; the clock starts when the lesson appears.
  const totals = useRef({ peeks: 0, retries: 0, rounds: 0, phraseTaps: 0, openedAt: 0 });
  const finished = useRef(false);
  useEffect(() => {
    totals.current.openedAt = performance.now();
  }, []);
  // Saves that waited for the network (slow 3G) are sent again here and whenever the phone is back online.
  useEffect(() => watchPending(), []);
  // Growth analytics: the lesson was opened (once per opening; not inside a preview and not for the demo).
  useEffect(() => {
    if (!embedded && owner !== "demo") growthEvent("lesson_started", { step });
  }, [embedded, owner, step]);

  // Growth analytics: each screen reached, so a drop-off shows its screen (13 Dec). Not inside a preview, not for the demo.
  const screenId = flow.screens[index]?.id;
  useEffect(() => {
    if (!embedded && owner !== "demo" && screenId) growthEvent("lesson_screen", { step, screen: screenId, n: index });
  }, [embedded, owner, step, screenId, index]);

  const muted = useSyncExternalStore(subscribeMute, readMuted, () => false);
  const toggleMute = () => {
    try {
      window.localStorage.setItem(MUTE_KEY, muted ? "0" : "1");
    } catch {
      // Not remembered; the sound stays as it was.
    }
    window.dispatchEvent(new Event(MUTE_EVENT));
  };

  const ctx: LessonContext = useMemo(
    () => ({ intro, details, extras, roundPeeks, answers, mistakes, practice, role, checks, lesson6, lesson4, finished: finishedAnswers, lesson7Ai, lesson7State, lesson7PaidNext, startRecommended }),
    [intro, details, extras, roundPeeks, answers, mistakes, practice, role, checks, lesson6, lesson4, finishedAnswers, lesson7Ai, lesson7State, lesson7PaidNext, startRecommended],
  );
  const screens = flow.screens;
  // Screens left out for this student (the 1-day plan practises fewer cards) are jumped over.
  const visible = useMemo(() => screens.map((sc, i) => (sc.skip?.(ctx) ? -1 : i)).filter((i) => i >= 0), [screens, ctx]);
  const position = Math.max(0, visible.indexOf(index));
  // A lesson with more than one card (lesson 6): its progress is counted in cards ("Mavzu 2/4"), one bar segment each.
  const cards = useMemo(() => {
    const order: string[] = [];
    const of: Record<string, number[]> = {};
    const group = screens[index]?.cardGroup;
    for (const v of visible) {
      const c = screens[v].card;
      if (!c || screens[v].cardGroup !== group) continue;
      if (!of[c]) {
        order.push(c);
        of[c] = [];
      }
      of[c].push(v);
    }
    return { order, of };
  }, [visible, screens, index]);
  // P1.1-B5/B6: a lesson that counts its own cards ("Savol 1/5") counts them only on a card's own screens; the mixed round,
  // the intro and the results carry no counter that would disagree with what is on the screen.
  const cardProgress =
    cards.order.length > 1 && (!flow.cardLabel || !!screens[index]?.card)
      ? {
          number: Math.max(1, cards.order.filter((c) => cards.of[c][0] <= index).length),
          total: cards.order.length,
          // Each card's share done: its screens up to (and including) the current one.
          segments: cards.order.map((c) => cards.of[c].filter((v) => v <= index).length / cards.of[c].length),
        }
      : undefined;

  // Once, after mount: what this browser kept. The newest typed details (they may still be on their way to the server),
  // and where this lesson was left (✕ or a closed tab) — or, from the next lesson's ‹, its last screen.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- runs once after mount: the server render cannot know this browser's progress */
    setWordsOwner(owner);
    seedFromServer(owner, serverProgress);
    const store = readStore(owner);
    const typedDetails = store.details;
    const typedExtras = store.extras;
    if (typedDetails) setDetails((d) => ({ ...d, ...typedDetails }));
    if (typedExtras) setExtras((e) => ({ ...e, ...typedExtras }));
    if (store.lesson6) setLesson6(store.lesson6);
    if (embedded) {
      setIndex(visible[0] ?? 0);
      setRestored(true);
      return;
    }
    if (step === "part-3-lesson-6") {
      // P3-B1: lesson 4's take is its own ticks (p3-4-result) when it has them, else what the browser heard (p3-4-answer).
      const l4 = store.finishedResults?.["part-3-lesson-4"]?.answers;
      setLesson4(l4?.["p3-4-result"] ?? l4?.["p3-4-answer"]);
    }
    if (step.startsWith("part-1-2-") || step.startsWith("part-1-1-")) setFinishedAnswers(Object.fromEntries(Object.entries(store.finishedResults ?? {}).map(([s, r]) => [s, r.answers])));
    if (store.done[step] && store.finishedAnswers?.[step]) setAnswers(store.finishedAnswers[step]);
    const finishedResult = store.done[step] ? store.finishedResults?.[step] : undefined;
    if (finishedResult) {
      setAnswers(finishedResult.answers);
      setMistakes(finishedResult.mistakes ?? {});
      setRoundPeeks(finishedResult.roundPeeks);
      setPractice(finishedResult.practice);
    }
    const atEnd = new URLSearchParams(window.location.search).get("at") === "end";
    const resume = store.resume[step];
    // Back into this lesson with the phone's back button (from the next lesson): its own history entry says where.
    const mark = historyMark();
    let at = visible[0] ?? 0;
    if (!atEnd && mark && mark.step === step && mark.index < screens.length) {
      setIndex(mark.index);
      // A finished lesson comes back whole; an unfinished one up to the screen it was on.
      setCompleted(Object.fromEntries(screens.filter((_, i) => store.done[step] || i < mark.index).map((s) => [s.id, true] as const)));
      if (resume) {
        setAnswers(resume.answers ?? {});
        setMistakes(resume.mistakes ?? {});
        setRoundPeeks(resume.roundPeeks ?? {});
        setPractice(resume.practice ?? {});
        setRole(resume.role);
      }
      setRestored(true);
      return;
    }
    if (atEnd) {
      at = visible[visible.length - 1] ?? 0;
      setCompleted(Object.fromEntries(screens.map((s) => [s.id, true] as const)));
    } else if (resume && resume.index > 0 && resume.index < screens.length) {
      at = resume.index;
      // Part 2 practice lost five of its seven topics (23 Dec): a place saved before that opens at the first screen not done
      // yet, so an old, larger index never lands on the summary and finishes the lesson by itself.
      if (step === "part-2-lesson-6") at = visible.find((v) => !resume.completed.includes(screens[v].id)) ?? at;
      setCompleted(Object.fromEntries(resume.completed.map((id) => [id, true] as const)));
      setAnswers(resume.answers ?? {});
      setMistakes(resume.mistakes ?? {});
      setRoundPeeks(resume.roundPeeks ?? {});
      setPractice(resume.practice ?? {});
      setRole(resume.role);
    }
    setIndex(at);
    // One history entry per screen up to here, so the phone's back button steps back through them.
    const first = visible[0] ?? 0;
    // `?at=end` is dropped from the address, so a reload does not jump to the end again.
    let url: string | undefined;
    if (atEnd) {
      const u = new URL(window.location.href);
      u.searchParams.delete("at");
      url = `${u.pathname}${u.search}${u.hash}`;
    }
    markHistory({ step, index: first }, "replace", url);
    for (const v of visible) if (v > first && v <= at) markHistory({ step, index: v }, "push");
    setRestored(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    // Only once: what was kept is read when the lesson opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Where the student is, kept after every step and answer (✕ "Natijangiz saqlanadi"). Reaching the last screen
  // finishes the lesson (the map shows it done); a finished lesson keeps no place: it opens from the beginning next time.
  const atLast = index === visible[visible.length - 1];
  useEffect(() => {
    if (!restored || finished.current || embedded) return;
    if (atLast) {
      finished.current = true;
      markDone(owner, step, { answers, mistakes, roundPeeks, practice });
      return;
    }
    saveResume(owner, step, { index, completed: Object.keys(completed), answers, mistakes, roundPeeks, practice, role, at: Date.now() });
  }, [restored, embedded, atLast, owner, step, index, completed, answers, mistakes, roundPeeks, practice, role]);

  // The details and extras typed so far, kept in this browser too: the next lesson has them even before the server does.
  useEffect(() => {
    if (restored && !embedded) saveTyped(owner, { details, extras });
  }, [restored, embedded, owner, details, extras]);

  // The phone's back button: back to the previous screen (the lesson's own history entries).
  useEffect(() => {
    if (embedded) return;
    const onPop = (e: PopStateEvent) => {
      const mark = (e.state as Record<string, unknown> | null)?.[HISTORY_KEY] as HistoryMark | undefined;
      if (mark && mark.step === step && typeof mark.index === "number") setIndex(mark.index);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [step, embedded]);

  const goTo = (to: number) => {
    const from = screens[index];
    if (from) setCompleted((c) => (c[from.id] ? c : { ...c, [from.id]: true }));
    setIndex(to);
    if (!embedded) markHistory({ step, index: to }, "push");
  };
  /** `picked`: an answer given just now that the screens to skip must count (an advance choice calls this from a timeout). */
  const onNext = (picked?: Record<string, string>) => {
    const c = picked ? { ...ctx, answers: { ...ctx.answers, ...picked } } : ctx;
    const order = picked ? screens.map((sc, i) => (sc.skip?.(c) ? -1 : i)).filter((i) => i >= 0) : visible;
    const to = order.find((v) => v > index);
    if (to !== undefined) goTo(to);
  };
  const retryScreen = (id: string) => {
    const target = screens.findIndex((s) => s.id === id);
    if (target < 0) return;
    // The lesson is already marked done when retry is offered from its finish screen; allow the next finish to update
    // the saved result as well as the in-memory answer.
    finished.current = false;
    setCompleted((current) => Object.fromEntries(Object.entries(current).filter(([screenId]) => screens.findIndex((s) => s.id === screenId) < target)));
    const cleared = clearLessonRetryResults(step, id, { answers, roundPeeks, practice });
    setAnswers(cleared.answers);
    setRoundPeeks(cleared.roundPeeks);
    setPractice(cleared.practice);
    goTo(target);
  };
  /** A small "later" link (Part 3, 2b: "Hozir daftarim yo’q"): remembers the choice and jumps to another screen of the lesson. */
  const jump = (screenId: string, answerId: string) => {
    const target = screens.findIndex((s) => s.id === screenId);
    if (target < 0) return;
    setAnswers((a) => ({ ...a, [answerId]: "skipped" }));
    goTo(target);
  };
  // "Orqaga" and ‹ (shown from step 2 on): one step back. Each step is a history entry, so this is the same as the
  // browser's and the phone's back button, and the two always stay in step.
  const onBack = () => {
    if (position === 0) return;
    if (embedded) {
      setIndex(visible[position - 1]);
      return;
    }
    const mark = historyMark();
    // The history entry is this screen's own: step back through it, so the phone's back button stays in step.
    if (mark && mark.step === step && mark.index === index) window.history.back();
    else {
      const to = visible[position - 1];
      setIndex(to);
      markHistory({ step, index: to }, "replace");
    }
  };
  // Out of the lesson, to the page it was opened from (Home, the list of lessons, a result) with one step back over all of
  // the lesson's own entries, so the phone's back button does not walk into the lesson again. A finished lesson, or one opened
  // from a link, goes to its list. The page is asked again for the new progress: the browser's copy is from before the lesson.
  const leave = () => {
    const here = `${window.location.pathname}${window.location.search}`;
    const target = backTarget(here, previousUrl(here), { href: exitHref, label: "" });
    const mark = historyMark();
    if (target.visited && mark?.step === step && (!atLast || target.href === exitHref)) {
      window.addEventListener("popstate", () => window.setTimeout(() => router.refresh(), 300), { once: true });
      window.history.go(-((mark.depth ?? 0) + 1));
    } else openInPlace(router, atLast ? exitHref : lastVisitTo(exitHref));
  };
  // ✕: straight out on the first screen and on a finished lesson; otherwise asked first (where they are is kept anyway).
  const onExit = () => {
    if (embedded) embedded.onClose();
    else if (position === 0 || atLast) leave();
    else setConfirmExit(true);
  };

  /** A round passed: counted into the lesson totals and sent to the log (never in demo mode). */
  const onRoundDone = (stats: RoundStats) => {
    totals.current.peeks += stats.peeks;
    totals.current.retries += stats.retries;
    totals.current.rounds += 1;
    totals.current.phraseTaps += stats.phraseTaps ?? 0;
    const peeks = { ...roundPeeks, [stats.round]: stats.peeks };
    setRoundPeeks(peeks);
    if (demo) return;
    logRound(stats);
  };
  const onLessonDone = () => {
    if (demo || embedded || totals.current.rounds === 0) return;
    const t = totals.current;
    logLesson({ lesson: String(flow.number), ms: performance.now() - t.openedAt, peeks: t.peeks, retries: t.retries, rounds: t.rounds, phraseTaps: t.phraseTaps }, "b2-part2-happy-day");
  };
  const screen = screens[index];
  const last = atLast;
  // Part 1.1 and 1.2: the answer map shows only where the student speaks (item 30).
  const speaking = useMemo(() => speaksOn(screen.items(ctx)), [screen, ctx]);
  // The practice sheet grows to full height when the student starts to record or say something (rounds, speaking, preparation).
  const practising = useMemo(() => speaking || screen.items(ctx).some((item) => PRACTISING_KINDS.has(item.kind)), [speaking, screen, ctx]);
  const onPractising = embedded?.onPractising;
  useEffect(() => {
    onPractising?.(practising);
  }, [onPractising, practising]);

  return (
    <div className={cx(embedded ? "absolute inset-0" : "fixed inset-0 z-50", "flex flex-col bg-page font-ui text-fg")} data-testid="lesson-player" data-step={flow.step} data-screen={screen.id}>
      <div className="relative mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col px-4">
        <TopBar
          flow={flow}
          screen={screen}
          muted={muted}
          onMute={toggleMute}
          onBack={onBack}
          onExit={onExit}
          position={position}
          total={visible.length}
          cardProgress={cardProgress}
          speaking={speaking}
          exitLabel={embedded?.exitLabel}
        />
        {step.startsWith("part-1-2-") && <PreloadPairs />}
        {demo && <DemoLabel variant="lesson" className="mt-2 self-start bg-card" />}
        {restored ? (
          <ScreenView
            // A new screen starts fresh: its own delivery and its own scroll, from its first message.
            key={screen.id}
            fast={!!flow.fastReveal}
            screen={screen}
            revisit={!!completed[screen.id]}
            ctx={ctx}
            tasks={tasks}
            muted={muted}
            hydrated={hydrated}
            last={last}
            nextHref={flow.finishHref?.(ctx) ?? nextHref}
            smallHref={embedded ? undefined : smallHref}
            smallLabel={flow.next.small?.label}
            embedded={embedded}
            recordIntro={recordIntro}
            recordDetails={recordDetails}
            demo={demo}
            onStartPart={(part, exam) => saveStartPart(owner, part, exam)}
            signedIn={signedIn}
            invite={!demo && !embedded && signedIn && invitesAfter(flow.step, LESSON_STEPS)}
            goalStep={!demo && !embedded ? flow.step : null}
            dayPlan={dayPlan && !embedded}
            onDetails={(patch) => setDetails((d) => ({ ...d, ...patch }))}
            onExtras={(patch) => setExtras((e) => ({ ...e, ...patch }))}
            onRoundDone={onRoundDone}
            onLessonDone={onLessonDone}
            onAnswer={(id, option, wrong) => {
              setAnswers((a) => ({ ...a, [id]: option }));
              if (wrong) setMistakes((m) => ({ ...m, [id]: (m[id] ?? 0) + 1 }));
            }}
            onPractice={(card, seconds) => setPractice((p) => ({ ...p, [card]: seconds }))}
            onCheck={(check) => {
              setChecks((c) => ({ ...c, [check.card]: check }));
              if (step === "part-2-lesson-6") saveLesson6Check(owner, check);
            }}
            onRole={setRole}
            onRetry={retryScreen}
            onJump={jump}
            onNext={onNext}
            onBack={position > 0 ? onBack : undefined}
            topBarTitle={topBarTitleOf(flow)}
            owner={owner}
            step={step}
            rateStep={!embedded && owner !== "demo" && step !== "intro" ? step : undefined}
          />
        ) : (
          <div className="min-h-0 flex-1" aria-busy="true" />
        )}
      </div>
      {confirmExit && (
        <LeaveDialog
          title="Darsdan chiqasizmi?"
          text="Natijangiz saqlanadi. Keyin shu joydan davom etasiz."
          stay="Darsni davom ettirish"
          leave="Chiqish"
          leaving="Yuklanmoqda…"
          onStay={() => setConfirmExit(false)}
          onLeave={leave}
        />
      )}
    </div>
  );
}

/** Items where the student speaks, records or repeats from memory: in a practice sheet they take the full height. */
const PRACTISING_KINDS: ReadonlySet<string> = new Set(["round", "speak", "prep", "practice", "bridge-attempt", "flip", "p3-round", "p3-say", "p3-prep", "p3-answer", "p3-flip"]);

/** What the top bar says as its title. */
const topBarTitleOf = (flow: LessonFlow): string => flow.title ?? "CEFRO qanday o’rgatadi";

/** More of the same screen. "Davom etish" is only ever the next step (26 Dec: one label meant both). Approved by Umid 26 Dec. */
const READ_ON = "Davomini o’qish";
const LESSON_EXIT = "Darsdan chiqish";
const ROUND_BUTTON =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-well hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
/** The top-left ‹ (item 35): a dark 24px icon in a 44×44px tap area. */
const BACK_BUTTON =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function TopBar({
  flow,
  screen,
  muted,
  onMute,
  onBack,
  onExit,
  position,
  total,
  cardProgress,
  speaking,
  exitLabel = LESSON_EXIT,
}: {
  /** In a practice sheet the ✕ is the sheet's close button and says so. */
  exitLabel?: string;
  flow: LessonFlow;
  screen: Screen;
  muted: boolean;
  onMute: () => void;
  onBack: () => void;
  onExit: () => void;
  position: number;
  total: number;
  cardProgress?: { number: number; total: number; segments: number[] };
  speaking: boolean;
}) {
  const answerBar = flow.number !== null && flow.number >= ANSWER_BAR_FROM && screen.timer !== undefined;
  const coverageSeconds = answerBar ? (screen.timer ?? 0) : screen.answerMap ? (screen.answerMap.seconds ?? 0) : null;
  // One bar at a time (23 Dec): where the answer map or the topic segments show, they are the progress; the step bar goes.
  const mapShown = answerBar || !!screen.answerMap || (speaking && (!!screen.part12Map || !!screen.part11Map));
  // "0 soniya tayyor" read like a failure: until something is ready the second line stays the step counter.
  const showCoverage = coverageSeconds !== null && coverageSeconds > 0;
  return (
    <header className="shrink-0 pt-1">
      <div className="flex h-11 items-center gap-1">
        {position > 0 ? (
          <button type="button" onClick={onBack} aria-label="Oldingi qadam" className={BACK_BUTTON} data-testid="lesson-back">
            <Icon name="chevronLeft" size={24} />
          </button>
        ) : exitLabel === LESSON_EXIT ? (
          // Step 1: ‹ goes back out, to where the lesson was opened from. The corner is never empty (26 Dec).
          <button type="button" onClick={onExit} aria-label="Orqaga" className={BACK_BUTTON} data-testid="lesson-back">
            <Icon name="chevronLeft" size={24} />
          </button>
        ) : (
          // A practice sheet has only its ✕ on step 1: the place stays, so the title does not move.
          <span className="size-11 shrink-0" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-body font-semibold">{topBarTitleOf(flow)}</p>
          {/* On a screen with the answer map the second line says what the answer covers (R3: no separate row for it); the
              step counter stays for screen readers and tests. */}
          {coverageSeconds !== null && (
            <p className={cx("text-caption font-medium tabular-nums text-accent-strong", !showCoverage && "sr-only")} data-testid={answerBar ? "timer-covered" : "answer-map-covered"}>
              {coverageText(coverageSeconds)}
            </p>
          )}
          <p className={cx("text-caption text-fg-muted", (showCoverage || (!!flow.cardLabel && !cardProgress)) && "sr-only")} data-testid="lesson-step">
            {cardProgress ? `${flow.cardLabel ?? "Mavzu"} ${cardProgress.number}/${cardProgress.total}` : `Qadam ${position + 1}/${total}`}
            {flow.minutes ? ` · ~${flow.minutes} daqiqa` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onMute}
          aria-pressed={muted}
          aria-label={muted ? "Ovozni yoqish" : "Ovozni o’chirish"}
          data-testid="lesson-mute"
          className={ROUND_BUTTON}
        >
          <Icon name={muted ? "soundOff" : "sound"} size={20} />
        </button>
        <button type="button" onClick={onExit} aria-label={exitLabel} className={ROUND_BUTTON} data-testid="lesson-exit">
          <Icon name="cross" size={20} />
        </button>
      </div>
      {cardProgress ? (
        // One segment per card: full when the card is done, partly filled while it is being done.
        <div
          role="progressbar"
          aria-label="Mavzular"
          aria-valuemin={0}
          aria-valuemax={cardProgress.total}
          aria-valuenow={cardProgress.segments.filter((x) => x >= 1).length}
          className="flex gap-1"
          data-testid="card-progress"
        >
          {cardProgress.segments.map((share, i) => (
            <span key={i} className="block h-0.5 flex-1 overflow-hidden rounded-full bg-well">
              {share > 0 && <span className="block h-full rounded-full bg-accent transition-[width] duration-500 ease-out" style={{ width: `${Math.round(share * 100)}%` }} />}
            </span>
          ))}
        </div>
      ) : (
        <LessonBar value={(position + 1) / total} label="Dars qadamlari" hidden={mapShown} />
      )}
      {speaking && screen.part12Map && <Part12AnswerMap map={screen.part12Map} />}
      {speaking && screen.part11Map && <Part12AnswerMap map={screen.part11Map} parts={PART11_MAP_PARTS} />}
      {answerBar && <AnswerBar screen={screen} seconds={screen.timer ?? 0} />}
      {screen.answerMap && <AnswerMap map={screen.answerMap} coverage={false} />}
    </header>
  );
}

/**
 * The lesson's own progress bar. Where the answer map shows (`hidden`) it is for screen readers only, so the screen has
 * one bar and the eye goes to it.
 */
function LessonBar({ value, label, hidden = false }: { value: number; label: string; hidden?: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className={hidden ? "sr-only" : "h-1.5 w-full overflow-hidden rounded-full bg-well"} data-testid="lesson-bar">
      <div className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * The bar for the answer being built (from lesson 2): the four parts side by side as 8px segments, each with its own
 * small sentence-case label right under it; what is covered ("15 soniya tayyor") is the header's second line. Grey = not reached; blue = done (full) or in progress (partly filled; the current part's label is bold).
 */
function AnswerBar({ screen, seconds }: { screen: Screen; seconds: number }) {
  const states = [screen.boshi, screen.ortasi, screen.oxiri, screen.savol3];
  return (
    <div className="mt-1" data-testid="timer-bar">
      <PartBar
        label="Javob qismlari"
        testId="answer-tracker"
        parts={TRACKER.map((part, i) => ({
          name: part.name,
          state: states[i],
          // In progress: as far as the answer reaches into this part, never less than a visible start.
          share: Math.min(0.9, Math.max(0.2, (seconds - part.from) / (part.to - part.from))),
        }))}
      />
    </div>
  );
}

function ScreenView({
  fast,
  screen,
  revisit,
  ctx,
  tasks,
  muted,
  hydrated,
  last,
  nextHref,
  smallHref,
  smallLabel,
  embedded,
  recordIntro,
  recordDetails,
  demo,
  owner,
  step,
  rateStep,
  onStartPart,
  signedIn,
  invite,
  goalStep,
  dayPlan,
  onDetails,
  onExtras,
  onRoundDone,
  onLessonDone,
  onAnswer,
  onPractice,
  onCheck,
  onRole,
  onRetry,
  onJump,
  onNext,
  onBack,
  topBarTitle,
}: {
  /** The flow asks for quicker bubbles (`fastReveal`). */
  fast: boolean;
  screen: Screen;
  /** The student already moved on from this screen (‹ back, or a resumed lesson): shown whole, nothing asked again. */
  revisit: boolean;
  ctx: LessonContext;
  tasks: PinnedTasks;
  muted: boolean;
  hydrated: boolean;
  last: boolean;
  nextHref: string;
  smallHref?: string;
  /** The last screen's small grey link text (the lesson's `next.small.label`). */
  smallLabel?: string;
  /** In a practice sheet the last button closes the sheet instead of opening the next lesson. */
  embedded?: { onClose: () => void; closeLabel: string };
  recordIntro: boolean;
  recordDetails: boolean;
  demo: boolean;
  /** Whose progress the lesson-end card counts, and which lesson this is. */
  owner: string;
  step: string;
  /** The lesson to rate with stars on its last screen (Umid, 8 Dec); undefined in a sheet, the demo and the intro. */
  rateStep?: string;
  /** Speakingga tanishtiruv, last screen: keep the part chosen to start with (resolves once saved or queued). */
  onStartPart: (part: StartPart, exam?: ExamWhen) => Promise<unknown>;
  signedIn: boolean;
  /** Show the invite under this lesson's finish (lessons 2, 4 and each part's last; signed-in students only, never the demo). */
  invite: boolean;
  /** The lesson counted toward the day's goal of 3 on its finish screen (growth/daily-goal.ts); null in a preview or the demo. */
  goalStep: string | null;
  /** The daily plan is on: the day's end shows under a lesson that finishes a day. */
  dayPlan: boolean;
  onDetails: (patch: StartDetails) => void;
  onExtras: (patch: ExtraDetails) => void;
  onRoundDone: (stats: RoundStats) => void;
  onLessonDone: () => void;
  onAnswer: (id: string, option: string, wrong: boolean) => void;
  onPractice: (card: string, seconds: number) => void;
  onCheck: (check: AnswerCheck) => void;
  onRole: (role: string) => void;
  onRetry: (id: string) => void;
  onJump: (screenId: string, answerId: string) => void;
  onNext: (picked?: Record<string, string>) => void;
  /** One step back ("Orqaga"); absent on step 1. */
  onBack?: () => void;
  /** The top bar's title (a screen title that only repeats it is not shown again). */
  topBarTitle: string;
}) {
  // A screen already done comes back as it was left: every message, the right answer picked (and its green replies).
  const revisited = useMemo(() => (revisit ? revisitState(screen, ctx) : null), [revisit, screen, ctx]);
  const [shown, setShown] = useState(0);
  const [fullOpen, setFullOpen] = useState(false);
  const [cheatOpen, setCheatOpen] = useState(false);
  const [myOpen, setMyOpen] = useState(false);
  const [extras, setExtras] = useState<Item[]>(() => revisited?.extras ?? []);
  const [solved, setSolved] = useState<Record<string, boolean>>(() => revisited?.solved ?? {});
  const [wrongOptions, setWrongOptions] = useState<Record<string, string[]>>({});
  const [picked, setPicked] = useState<string | null>(() => revisited?.picked ?? null);
  const scroller = useRef<HTMLDivElement>(null);
  const manual = useRef(revisit);
  const reduce = useReducedMotion();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  /** The daily plan's day ended with this lesson (DayEnd says so): Home is the main button, the next lesson a small link. */
  const [dayDone, setDayDone] = useState<{ part: string; day: number } | null>(null);
  const onDayDone = useCallback((v: { part: string; day: number }) => setDayDone(v), []);
  /** Step 2 of the day's end: the day and tomorrow shown, after "Davom etish" (Umid, 29 Dec; Duolingo's order). */
  const [dayShown, setDayShown] = useState(false);
  /** As on Duolingo, the commit button comes once the streak has played in (~1.3 s; at once with reduced motion). */
  const [commitReady, setCommitReady] = useState(false);
  useEffect(() => {
    if (!dayShown) return;
    const timer = window.setTimeout(() => setCommitReady(true), reduce ? 0 : 1300);
    return () => window.clearTimeout(timer);
  }, [dayShown, reduce]);
  // Speakingga tanishtiruv, last screen: the chosen part is kept (where Home starts from now on), then its lesson 0 opens.
  const startChosen = async () => {
    const part = screen.startChoice ? ctx.answers[screen.startChoice] : undefined;
    if (!isStartPart(part)) return;
    setLeaving(true);
    // The speaking date is asked on Home now (owner, 14 Dec); here only the part is kept.
    await onStartPart(part, keptExamRange());
    // A visitor with no account signs up first (owner, 11 Dec: so lesson reminders can reach them). Then Home, not the
    // lesson (owner, 14 Dec): the student sees where they are (exam countdown, parts) and the chosen part's card first.
    router.push(signedIn || demo ? afterIntroHref(demo, part) : `/register?next=${encodeURIComponent(AFTER_INTRO_HREF)}`);
  };
  const finishIntro = async () => {
    setLeaving(true);
    // Tried for up to 8 s and kept for later if the network is bad: the student always goes on.
    await saveReliably("/api/account/lesson-intro", {});
    router.push(nextHref);
  };
  // Speakingga tanishtiruv, last screen: once a part is picked, where its button goes (sign-up for a visitor, else the
  // part's first lesson) is fetched ahead, so the tap opens it at once instead of waiting for the server on mobile data.
  const pickedPart = screen.startChoice ? ctx.answers[screen.startChoice] : undefined;
  const pickedHref = isStartPart(pickedPart) ? (signedIn || demo ? afterIntroHref(demo, pickedPart) : `/register?next=${encodeURIComponent(AFTER_INTRO_HREF)}`) : null;
  useEffect(() => {
    if (pickedHref) router.prefetch(pickedHref);
  }, [pickedHref, router]);
  // The last screen: the next lesson is fetched ahead, so its button opens it at once even on a slow connection.
  useEffect(() => {
    if (last && !recordIntro) router.prefetch(nextHref);
  }, [last, recordIntro, nextHref, router]);

  // Lesson 2.4: leaving the screen saves the student's details for every later lesson (never in demo mode). The save
  // never holds the student back: it waits for the network on its own, and the details are kept in this browser too.
  const goNext = () => {
    if (recordDetails && !demo && (screen.saveDetails || screen.saveExtras)) saveToServer(screen.saveDetails ? { details: ctx.details } : { extras: ctx.extras });
    if (screen.savePlan) saveScorePlan(owner, ctx.answers[screen.savePlan] ?? planText(DEFAULT_PLAN));
    // A failed task that sends the student back to an earlier screen of the lesson (Part 1.2, 2.6 → 2.4c).
    if (screen.nextBack?.when(ctx)) return onRetry(screen.nextBack.screenId);
    onNext();
  };

  const items = useMemo(() => [...screen.items(ctx), ...extras], [screen, ctx, extras]);
  /** The first item after the last "go on" tap (nextPause). */
  const [goOnFrom, setGoOnFrom] = useState(0);
  /** How many parts of the screen's Part 3 skeleton are open. */
  const [skeletonParts, setSkeletonParts] = useState(1);

  // Lines arrive one by one; with "reduce motion", and on a screen already done, they are all there at once.
  const instant = reduce || revisit;
  const count = instant ? items.length : shown;
  // A chat, not a wall of text (23 Dec): after every two messages the student taps to hear the next ones. A single message
  // left before the end, or before something to do, comes along without another tap.
  const pauseAt = instant ? null : nextPause(items, goOnFrom);
  // The whole Part 3 skeleton at once was the longest text in the lessons (24 Dec): it opens one part per tap.
  const skeleton = instant ? undefined : items.slice(0, shown).find((i): i is Extract<Item, { kind: "p3-skeleton" }> => i.kind === "p3-skeleton" && i.fill === "gaps" && i.parts.length > 2);
  const skeletonOpen = !skeleton || skeletonParts >= skeleton.parts.length;
  const paused = !skeletonOpen || (pauseAt !== null && shown >= pauseAt);
  useEffect(() => {
    if (instant || paused || shown >= items.length) return;
    const prev = items[shown - 1];
    const delay = fast
      ? shown === 0 ? 200 : prev?.kind === "msg" ? 250 + Math.min(prev.text.length * 2, 350) : 250
      : shown === 0 ? 350 : prev?.kind === "msg" ? 450 + Math.min(prev.text.length * 5, 800) : 500;
    const id = window.setTimeout(() => {
      setShown((n) => n + 1);
      playSound("tick", muted);
    }, delay);
    return () => window.clearTimeout(id);
  }, [shown, items, instant, paused, muted, fast]);

  // Scroll to the newest line, unless the student scrolled by hand on this screen or prefers reduced motion. A screen
  // already done opens at its top, like a page read before.
  useEffect(() => {
    const el = scroller.current;
    if (!el || manual.current || reduce) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [count, reduce]);

  // Interactive pieces grow after a tap (a round passes, a result appears): follow them, as new messages are followed.
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const inner = content.current;
    if (!inner || reduce || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      const el = scroller.current;
      if (el && !manual.current) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    });
    ro.observe(inner);
    return () => ro.disconnect();
  }, [reduce]);

  // A screen opens at its first message: nothing sits above it, under the top bar.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    if (screen.finish && !revisit) {
      playSound("milestone", muted);
      onLessonDone();
    }
    // Only when the finishing screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickChoice = useCallback(
    (item: Extract<Item, { kind: "choice" }>, option: ChoiceOption) => {
      if (item.advance) {
        setPicked(option.id);
        onAnswer(item.id, option.id, false);
        // The pick goes with it: it may skip screens (Part 1.1 lesson 2's "G‘oya topaman", 29 Dec), and the timeout's onNext
        // is from before the answer was saved.
        window.setTimeout(() => onNext({ [item.id]: option.id }), reduce ? 0 : 350);
        return;
      }
      if (item.free) {
        setPicked(option.id);
        onAnswer(item.id, option.id, false);
        return;
      }
      if (item.reveal) {
        playSound(option.correct ? "correct" : "mistake", muted);
        setPicked(option.id);
        onAnswer(item.id, option.id, false);
        setExtras((e) => [...e, ...(option.correct ? option.right ?? [] : option.wrong ?? []).map((text, i, all): Item => ({ kind: "msg", text, ...(i === 0 && all.length > 0 ? { tone: option.correct ? "good" as const : "mistake" as const } : {}) }))]);
        return;
      }
      if (option.correct) {
        playSound("correct", muted);
        setSolved((s) => ({ ...s, [item.id]: true }));
        setPicked(option.id);
        onAnswer(item.id, option.id, false);
        setExtras((e) => [...e, ...(option.right ?? []).map((text): Item => ({ kind: "msg", text, tone: "good" }))]);
      } else {
        playSound("mistake", muted);
        setWrongOptions((w) => ({ ...w, [item.id]: [...(w[item.id] ?? []), option.id] }));
        onAnswer(item.id, option.id, true);
        setExtras((e) => [...e, ...(option.wrong ?? []).map((text, i, all): Item => ({ kind: "msg", text, tone: i < all.length - 1 ? "mistake" : undefined }))]);
      }
    },
    [muted, onAnswer, onNext, reduce],
  );

  const roundPassed = useCallback(
    (item: Extract<Item, { kind: "round" | "flip" }>, stats: RoundStats) => {
      playSound("correct", muted);
      setSolved((s) => ({ ...s, [item.id]: true }));
      onRoundDone(stats);
      if (item.kind === "round") setExtras((e) => [...e, ...(item.afterPass ?? []).map((text): Item => ({ kind: "msg", text }))]);
      if (item.advance) window.setTimeout(onNext, reduce ? 0 : 900);
    },
    [muted, onNext, onRoundDone, reduce],
  );
  /** A Part 3 round passed: the peeks it took are kept as the answer ("peek-0" = none), nothing goes to the Part 2 log. */
  const p3RoundPassed = useCallback(
    (item: Extract<Item, { kind: "p3-round" }>, stats: RoundStats) => {
      playSound("correct", muted);
      setSolved((s) => ({ ...s, [item.id]: true }));
      onAnswer(item.id, `peek-${stats.peeks}`, false);
      if (item.advance) window.setTimeout(onNext, reduce ? 0 : 900);
    },
    [muted, onAnswer, onNext, reduce],
  );
  /** A Part 3 tapping or speaking piece is complete (`final`: the first time; later calls only update what it kept). */
  const p3TaskDone = useCallback(
    (item: { id: string; advance?: boolean }, result: string, final = true) => {
      if (final) {
        playSound("correct", muted);
        setSolved((s) => ({ ...s, [item.id]: true }));
      }
      onAnswer(item.id, result, false);
      if (final && item.advance) window.setTimeout(onNext, reduce ? 0 : 900);
    },
    [muted, onAnswer, onNext, reduce],
  );
  /** The Q3 speaking check was shown (never blocks after that). */
  const taskDone = useCallback(
    (id: string, result?: string) => {
      playSound("correct", muted);
      setSolved((s) => ({ ...s, [id]: true }));
      onAnswer(id, result ?? "done", false);
    },
    [muted, onAnswer],
  );

  const delivered = count >= items.length && skeletonOpen;
  const pin = screen.pinnedFor?.(ctx) ?? screen.pinned;
  const pinned = pin ? tasks[pin.taskId] : undefined;
  const choice = items.find((i): i is Extract<Item, { kind: "choice" }> => i.kind === "choice");
  // A round, the flip drill or the speaking check holds the black button back until it is passed (they all have a tap-to-confirm way through).
  const round = items.filter((i): i is Extract<Item, { kind: "round" | "flip" | "speak" | "prep" | "practice" | "bridge-attempt" | "p3-round" | "p3-build" | "p3-say" | "p3-prep" | "p3-answer" | "p3-flip" }> =>
    i.kind === "round" || i.kind === "flip" || i.kind === "speak" || i.kind === "prep" || i.kind === "practice" || i.kind === "bridge-attempt" || i.kind === "p3-round" ||
    i.kind === "p3-build" || i.kind === "p3-say" || i.kind === "p3-prep" || i.kind === "p3-answer" || i.kind === "p3-flip",
  );
  // A reading or round screen (the student reads their own text aloud): the pinned card folds to one line.
  const reading = items.some((i) => i.kind === "round" || i.kind === "p3-round" || i.kind === "flip" || (i.kind === "start" && i.mode === "personal"));
  const blocked = !revisit && ((!!choice && !!choice.retry && !solved[choice.id]) || (!!choice?.reveal && picked === null) || round.some((item) => !solved[item.id]));
  // A screen that moves on by itself (a pick, a passed round) has no button; back on it, "Davom etish" moves on.
  const buttonLabel = screen.button?.(ctx) ?? (revisit && !last ? "Davom etish" : undefined);
  const showButton = !!buttonLabel && delivered && !blocked && !part12Open(items, ctx, revisit) && !part11Open(items, ctx, revisit);
  const notReady = screen.ready ? !screen.ready(ctx) : false;
  // "Orqaga" next to the black button, from step 2 on. Screens with recording controls keep only the top ‹, and so do the
  // lesson-finish screens (review R6: they already stack the next lesson, the full answer and "Keyinroq"; item 35 covers
  // "Davom etish" screens only).
  const showBack = !!onBack && !hasRecordingControls(items) && !screen.finish;
  const withBack = (button: React.ReactNode) =>
    showBack ? (
      <div className="flex gap-2">
        <PillAction size="lg" variant="outline" className="basis-1/3" onClick={onBack} testId="lesson-back-button">
          Orqaga
        </PillAction>
        <div className="flex basis-2/3 [&>*]:w-full">{button}</div>
      </div>
    ) : (
      button
    );

  return (
    <>
      {pinned && pin && <PinnedCard task={pinned} pinned={pin} compact={reading} />}
      <div
        ref={scroller}
        onWheel={() => (manual.current = true)}
        onTouchMove={() => (manual.current = true)}
        onFocusCapture={(e) => {
          // A field gets the focus: the phone keyboard is opening. Keep the field (with its label) in sight above it.
          const field = e.target instanceof HTMLElement && e.target.matches("input, textarea") ? e.target.closest<HTMLElement>("[data-field]") ?? e.target : null;
          if (!field) return;
          manual.current = true;
          keepInSight(field);
        }}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain py-3"
        data-testid="lesson-chat"
      >
        <div ref={content} className="space-y-3">
        {screen.title && !repeatsTopBar(screen.title, topBarTitle) && <h1 className="text-title font-semibold tracking-[-0.01em]">{screen.title}</h1>}
        {items.slice(0, count).map((item, i) => (
          <ItemView
            key={i}
            item={item === skeleton ? { ...skeleton, parts: skeleton.parts.slice(0, skeletonParts) } : item}
            ctx={ctx}
            onDetails={onDetails}
            onExtras={onExtras}
            onRoundPassed={roundPassed}
            onP3Round={p3RoundPassed}
            onP3Task={p3TaskDone}
            onTaskDone={taskDone}
            onTaskRetry={(id) => { setSolved((s) => ({ ...s, [id]: false })); onAnswer(id, "", false); }}
            onSet={(id, value) => onAnswer(id, value, false)}
            onPractice={onPractice}
            onCheck={onCheck}
            onRole={onRole}
            // A free choice shows its own saved answer, so two questions on one screen (intro, last screen) keep both picks.
            picked={item.kind === "choice" && item.free ? (typeof ctx.answers[item.id] === "string" ? (ctx.answers[item.id] as string) : null) : picked}
            wrong={item.kind === "choice" ? (wrongOptions[item.id] ?? []) : []}
            solved={"id" in item ? !!solved[item.id] : false}
            hydrated={hydrated}
            onPick={pickChoice}
            revisit={revisit}
            // The avatar sits on the last bubble of a group of messages (the typing bubble counts as the tail while it shows).
            avatar={!(items[i + 1]?.kind === "msg" && i + 1 < count) && !(i === count - 1 && !delivered && !paused)}
          />
        ))}
        {!delivered && !paused && <Typing />}
        {screen.finish && delivered && <LessonDone owner={owner} step={step} title={topBarTitle} still={instant} />}
        {screen.finish && delivered && dayPlan && <DayEnd owner={owner} step={step} count={!revisit && !demo} revealed={dayShown} onFinished={onDayDone} />}
        {/* 29 Dec (Umid's phone): the invite card sat in the fixed footer with the stars, the button and "Keyinroq", and took
            half the screen. It is in the scrolling chat now, under the lesson's and the day's end. */}
        {screen.finish && delivered && invite && <LessonInvite />}
        {screen.finish && delivered && goalStep && <DailyGoal step={goalStep} count={!revisit} />}
        {/* A last screen with its own questions (the first lesson's exam date and part): the stars sit apart at the end of
            the chat, not beside the big button, so rating and moving on are two separate things (14 Dec, session replays). */}
        {last && rateStep && delivered && screen.startChoice && (
          <div className="mt-2 border-t border-line pt-4">
            <LessonRating step={rateStep} />
          </div>
        )}
        </div>
      </div>
      {cheatOpen && (
        <CheatSheet
          onClose={() => setCheatOpen(false)}
          rules={items.some((i) => i.kind === "rules" && i.set === "part3") ? PART3_RULES : items.some((i) => i.kind === "p11" && i.piece.type === "rules11") ? PART11_RULES : undefined}
          extra={
            items.some((i) => i.kind === "p11" && i.piece.type === "rules11") ? (
              <PillAction size="md" variant="light" onClick={() => setMyOpen(true)} testId="cheat-my-answers">
                Mening javoblarim
              </PillAction>
            ) : undefined
          }
        />
      )}
      {myOpen && <MyAnswersSheet onClose={() => setMyOpen(false)} />}
      {fullOpen && <FullAnswerSheet includeQ3={screen.savol3 === "done"} details={ctx.details} extras={ctx.extras} onClose={() => setFullOpen(false)} />}
      {/* The button's place is kept at the bottom from the start: it appears there, and nothing above it jumps. */}
      {paused ? (
        <footer className="shrink-0 pb-5 pt-2">
          <PillAction size="lg" variant="light" icon="chevronDown" className="lesson-pop w-full" onClick={() => { manual.current = false; if (skeletonOpen) setGoOnFrom(shown); else setSkeletonParts((n) => n + 1); }} testId="lesson-more">
            {READ_ON}
          </PillAction>
        </footer>
      ) : (buttonLabel || (screen.finish && smallHref) || screen.later) && (
        <footer className="shrink-0 space-y-2 pb-5 pt-2 text-center">
          {last && rateStep && showButton && !screen.startChoice && <LessonRating step={rateStep} />}
          {buttonLabel && !showButton && (
            <span aria-hidden="true" className="invisible block h-12" />
          )}
          {showButton &&
            withBack(
              last && screen.startChoice ? (
                <PillAction size="lg" className="w-full" onClick={startChosen} disabled={!hydrated || notReady || leaving} state={leaving ? "busy" : "idle"} testId="lesson-next">
                  {leaving ? "Yuklanmoqda…" : buttonLabel}
                </PillAction>
              ) : last && recordIntro ? (
                <PillAction size="lg" className="w-full" onClick={finishIntro} disabled={!hydrated || leaving} state={leaving ? "busy" : "idle"} testId="lesson-next">
                  {leaving ? "Yuklanmoqda…" : buttonLabel}
                </PillAction>
              ) : last && embedded ? (
                <PillAction size="lg" className="w-full" onClick={embedded.onClose} testId="lesson-next">
                  {embedded.closeLabel}
                </PillAction>
              ) : last && dayDone && !dayShown ? (
                <PillAction size="lg" className="w-full" onClick={() => setDayShown(true)} testId="lesson-day-continue">
                  Davom etish
                </PillAction>
              ) : last && dayDone && !commitReady ? (
                <div className="h-14" aria-hidden="true" />
              ) : last && dayDone ? (
                <PillButton
                  href={mockLink(AFTER_INTRO_HREF, demo)}
                  size="lg"
                  className={cx("lesson-pop w-full", leaving && "pointer-events-none opacity-60")}
                  onClick={() => {
                    setLeaving(true);
                    if (!demo) growthEvent("day_committed", dayDone);
                  }}
                >
                  {leaving ? "Yuklanmoqda…" : DAY_PLAN_COPY.commit}
                </PillButton>
              ) : last ? (
                <PillButton href={nextHref} size="lg" className={cx("w-full", leaving && "pointer-events-none opacity-60")} onClick={() => setLeaving(true)}>
                  {leaving ? "Yuklanmoqda…" : buttonLabel}
                </PillButton>
              ) : (
                <PillAction size="lg" className="w-full" onClick={goNext} disabled={!hydrated || notReady || leaving} testId="lesson-next">
                  {buttonLabel}
                </PillAction>
              ),
            )}
          {showButton && screen.fullAnswer && (
            <PillAction size="lg" variant="light" className="w-full" onClick={() => setFullOpen(true)} testId="lesson-full-answer">
              To’liq javobimni ko’rish
            </PillAction>
          )}
          {showButton && screen.myAnswers && (
            <PillAction size="lg" variant="light" className="w-full" onClick={() => setMyOpen(true)} testId="lesson-my-answers">
              Mening javoblarim
            </PillAction>
          )}
          {showButton && screen.cheatSheet && (
            <PillAction size="lg" variant="light" className="w-full" onClick={() => setCheatOpen(true)} testId="lesson-cheat-sheet">
              Shpargalka
            </PillAction>
          )}
          {screen.retry?.when(ctx) && (
            <PillAction size="lg" variant="light" className="w-full" onClick={() => onRetry(typeof screen.retry!.screenId === "function" ? screen.retry!.screenId(ctx) : screen.retry!.screenId)} testId="lesson-retry">
              {screen.retry.label}
            </PillAction>
          )}
          {screen.skipTo && delivered && !revisit && (
            <button
              type="button"
              onClick={() => onJump(screen.skipTo!.screenId, screen.skipTo!.answerId)}
              data-testid="lesson-skip"
              className="inline-flex h-11 items-center px-3 text-label font-medium text-fg-muted underline underline-offset-2 hover:text-fg"
            >
              {screen.skipTo.label}
            </button>
          )}
          {last && dayDone && commitReady && !embedded && (
            <Link href={nextHref} data-testid="lesson-day-next" className="inline-flex h-11 items-center px-3 text-label font-medium text-fg-muted underline underline-offset-2 hover:text-fg">
              {DAY_PLAN_COPY.startTomorrowNow}
            </Link>
          )}
          {screen.finish && delivered && smallHref && !dayDone && (
            <Link href={smallHref} className="inline-flex h-11 items-center px-3 text-label font-medium text-fg-muted underline underline-offset-2 hover:text-fg">
              {smallLabel ?? "Keyinroq davom etaman"}
            </Link>
          )}
          {screen.later && delivered && (
            <Link href={screen.laterHref ? mockLink(screen.laterHref, demo) : nextHref} data-testid="lesson-later" className="inline-flex h-11 items-center px-3 text-label font-medium text-fg-muted underline underline-offset-2 hover:text-fg">
              Keyinroq davom etaman
            </Link>
          )}
        </footer>
      )}
    </>
  );
}

/** How many things to read (messages, plain cards) arrive before the student taps to go on. */
const READS_IN_A_ROW = 2;
const READING_KINDS = new Set<Item["kind"]>(["msg", "card"]);

/**
 * Where the chat waits for a tap: the index of the first item not shown yet, or null when the rest arrives by itself. Only
 * things to read are held back; a task, a choice or an example to work with always comes at once.
 */
export function nextPause(items: readonly Item[], from: number): number | null {
  let run = 0;
  for (let i = from; i < items.length; i++) {
    if (!READING_KINDS.has(items[i].kind)) {
      // The Part 3 skeleton is a full screen of reading by itself: what follows it waits for a tap.
      run = items[i].kind === "p3-skeleton" ? READS_IN_A_ROW : 0;
      continue;
    }
    run += 1;
    if (run <= READS_IN_A_ROW) continue;
    // One thing left before the end or before the next task: not worth a tap.
    const next = items[i + 1];
    if (!next || !READING_KINDS.has(next.kind)) {
      run = 0;
      continue;
    }
    return i;
  }
  return null;
}

/** The screen title is not repeated as a heading under the top bar when the top bar already says it. */
function repeatsTopBar(title: string, topBarTitle: string): boolean {
  const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return plain(title) === plain(topBarTitle);
}

/** Lesson pieces with recording controls (they sit at the bottom of the screen): such screens keep only the top ‹. */
const RECORDING_KINDS = new Set<Item["kind"]>(["speak", "practice", "prep", "bridge-attempt", "p3-say", "p3-answer", "p3-prep", "p3-flip"]);
const RECORDING_P11 = new Set(["baseline", "say", "own", "take4", "set6"]);
const RECORDING_P12 = new Set(["timed-read", "picture-task", "follow-up", "full-task"]);
function hasRecordingControls(items: readonly Item[]): boolean {
  return items.some(
    (i) => RECORDING_KINDS.has(i.kind) || (i.kind === "p11" && RECORDING_P11.has(i.piece.type)) || (i.kind === "p12" && RECORDING_P12.has(i.piece.type)),
  );
}

/**
 * Scrolls a focused field into the visible part of the screen once the phone keyboard has opened (Android resizes only
 * the visual viewport, so the field would otherwise sit behind the keyboard). Again whenever the keyboard changes size.
 */
function keepInSight(field: HTMLElement): void {
  const scroll = () => field.scrollIntoView({ block: "start", behavior: "smooth" });
  window.setTimeout(scroll, 300);
  const vv = window.visualViewport;
  if (!vv) return;
  const onResize = () => {
    if (document.activeElement && field.contains(document.activeElement)) scroll();
  };
  vv.addEventListener("resize", onResize);
  field.addEventListener("focusout", () => vv.removeEventListener("resize", onResize), { once: true });
}

/**
 * A screen already done, as it was left: the choice's picked answer and, for a task that had to be got right, its green
 * replies again; every round, drill and speaking check counts as passed (nothing is asked twice).
 */
function revisitState(screen: Screen, ctx: LessonContext): { picked: string | null; solved: Record<string, boolean>; extras: Item[] } {
  const items = screen.items(ctx);
  const solved: Record<string, boolean> = {};
  let picked: string | null = null;
  const extras: Item[] = [];
  for (const item of items) {
    if (item.kind === "round" || item.kind === "flip" || item.kind === "speak" || item.kind === "prep" || item.kind === "practice" || item.kind === "p3-round") solved[item.id] = true;
    if (item.kind === "bridge-attempt" && ctx.answers[item.id]) solved[item.id] = true;
    if (item.kind === "choice") {
      const answer = ctx.answers[item.id];
      const option = item.options.find((o) => o.id === answer);
      // A pick that moved on by itself can be made again (it is the way forward); a retry task stays answered.
      if (option && item.reveal) {
        picked = option.id;
        extras.push(...(option.correct ? option.right ?? [] : option.wrong ?? []).map((text, i): Item => ({ kind: "msg", text, ...(i === 0 ? { tone: option.correct ? "good" as const : "mistake" as const } : {}) })));
      } else if (option && !item.advance) {
        picked = option.id;
        if (item.retry && option.correct) {
          solved[item.id] = true;
          extras.push(...(option.right ?? []).map((text): Item => ({ kind: "msg", text, tone: "good" })));
        }
      }
    }
  }
  return { picked, solved, extras };
}

const REDUCE = "(prefers-reduced-motion: reduce)";
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (on) => {
      const q = window.matchMedia(REDUCE);
      q.addEventListener("change", on);
      return () => q.removeEventListener("change", on);
    },
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

function Typing() {
  return (
    <div className="lesson-pop flex items-end gap-2" aria-hidden="true">
      <TeacherAvatar />
      <div className="inline-flex h-9 items-center gap-1 rounded-2xl rounded-bl-md bg-card px-4">
        <span className="typing-dot size-1.5 rounded-full bg-fg-subtle" style={{ animationDelay: "0ms" }} />
        <span className="typing-dot size-1.5 rounded-full bg-fg-subtle" style={{ animationDelay: "150ms" }} />
        <span className="typing-dot size-1.5 rounded-full bg-fg-subtle" style={{ animationDelay: "300ms" }} />
      </div>
    </div>
  );
}

function PinnedCard({ task, pinned, compact }: { task: { title: string; prompts: string[] }; pinned: Pinned; compact: boolean }) {
  // Reading and round screens: one line (the highlighted question) so the text to read keeps the screen; tap to open.
  const [open, setOpen] = useState(!compact);
  const line = pinned.highlight ? task.prompts[pinned.highlight - 1] : undefined;
  if (!open) {
    return (
      <section aria-label={`Karta: ${task.title}`} data-testid="pinned-card" data-collapsed="true" className="mt-2 shrink-0">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          className="flex h-11 w-full items-center gap-2 rounded-tile bg-card px-3 text-left shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span className="shrink-0 text-caption font-medium text-fg-muted">{task.title}</span>
          {line && (
            <span className="min-w-0 flex-1 truncate text-label font-semibold" lang="en">
              {pinned.highlight}. {line}
            </span>
          )}
          {!line && <span className="flex-1" />}
          <Icon name="chevronDown" size={16} className="shrink-0 text-fg-muted" />
          <span className="sr-only">Kartani ochish</span>
        </button>
      </section>
    );
  }
  return (
    <section aria-label={`Karta: ${task.title}`} data-testid="pinned-card" className="mt-2 shrink-0 rounded-tile bg-card px-3 py-2 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <p className="text-caption font-medium text-fg-muted">{task.title}</p>
        {compact && (
          <button type="button" onClick={() => setOpen(false)} aria-expanded={true} className="-my-1 inline-flex h-8 items-center gap-1 rounded-full px-2 text-caption text-fg-muted hover:bg-well">
            Yig’ish <Icon name="chevronDown" size={14} className="rotate-180" />
          </button>
        )}
      </div>
      <ol className="mt-1 space-y-0.5">
        {task.prompts.map((prompt, i) => {
          const mark = pinned.marks?.[i];
          const on = pinned.highlight === i + 1;
          return (
            <li key={prompt} className={cx("flex items-start gap-2 rounded-lg px-1.5 py-0.5 text-label", on ? "bg-well font-semibold" : "text-fg-muted")} data-highlight={on || undefined}>
              <span className="w-3 shrink-0">{i + 1}</span>
              <span className="min-w-0 flex-1">{prompt}</span>
              {mark && <Icon name={mark === "check" ? "check" : "cross"} size={14} className={cx("mt-0.5 shrink-0", mark === "cross" ? "text-fg-muted" : "text-fg")} />}
              {mark && <span className="sr-only">{mark === "check" ? "javob bor" : "javob yo’q"}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** A message's `**bold**` parts (the lesson titles in the roadmap) as <strong>; everything else is plain text. */
function withBold(text: string): React.ReactNode {
  return text.split("**").map((part, i) => (i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part));
}

/** A message with `**bold**` and the START's gaps: `[[gap:yil]]` (dashed box with its label), `[[topic:happy days]]` (grey chip). */
function richText(text: string): React.ReactNode {
  const parts = text.split(/(\[\[(?:gap|topic):[^\]]+\]\])/);
  if (parts.length === 1) return withBold(text);
  return parts.map((part, i) => {
    const m = /^\[\[(gap|topic):([^\]]+)\]\]$/.exec(part);
    if (!m) return <span key={i}>{withBold(part)}</span>;
    return m[1] === "gap" ? <GapBox key={i} label={m[2]} /> : <TopicChip key={i} text={m[2]} />;
  });
}

function ItemView({
  item,
  ctx,
  onDetails,
  onExtras,
  onRoundPassed,
  onP3Round,
  onP3Task,
  onTaskDone,
  onTaskRetry,
  onPractice,
  onCheck,
  onRole,
  onSet,
  picked,
  wrong,
  solved,
  hydrated,
  onPick,
  revisit,
  avatar = true,
}: {
  item: Item;
  ctx: LessonContext;
  /** Sets one answer of this lesson as it is (the intro's speaking date). */
  onSet: (id: string, value: string) => void;
  /** A teacher message shows its avatar only when it is the last bubble of a group. */
  avatar?: boolean;
  onDetails: (patch: StartDetails) => void;
  onExtras: (patch: ExtraDetails) => void;
  onRoundPassed: (item: Extract<Item, { kind: "round" | "flip" }>, stats: RoundStats) => void;
  onP3Round: (item: Extract<Item, { kind: "p3-round" }>, stats: RoundStats) => void;
  onP3Task: (item: { id: string; advance?: boolean }, result: string, final?: boolean) => void;
  onTaskDone: (id: string, result?: string) => void;
  onTaskRetry: (id: string) => void;
  onPractice: (card: string, seconds: number) => void;
  onCheck: (check: AnswerCheck) => void;
  onRole: (role: string) => void;
  picked: string | null;
  wrong: string[];
  solved: boolean;
  hydrated: boolean;
  onPick: (item: Extract<Item, { kind: "choice" }>, option: ChoiceOption) => void;
  /** The screen is already done: rounds show as passed. */
  revisit: boolean;
}) {
  switch (item.kind) {
    case "msg":
      return (
        <div data-testid="lesson-msg" data-tone={item.tone} className="lesson-pop flex max-w-[95%] items-end gap-2">
          <TeacherAvatar hidden={!avatar} />
          {/* A chat bubble: white fill, no border, no shadow. The cards (English text) keep their own thin border. */}
          <div
            className={cx(
              "flex min-w-0 max-w-[90%] items-start gap-2 rounded-2xl rounded-bl-md bg-card px-4 py-2.5",
              // A mistake: the amber only as a thin line beside it, never a fill.
              item.tone === "mistake" && "border-l-2 border-mark",
            )}
          >
            {/* One tick: a "good" line whose text already starts with "✓" does not get the icon as well (P1.1-B2). */}
            {item.tone && !(item.tone === "good" && item.text.trimStart().startsWith("✓")) && <Icon name={item.tone === "good" ? "check" : "alert"} size={16} className={cx("mt-0.5 shrink-0", item.tone === "mistake" ? "text-mark" : "text-fg")} />}
            {item.tone && <span className="sr-only">{item.tone === "good" ? "To’g’ri:" : "Xato:"}</span>}
            <p className="min-w-0 whitespace-pre-line text-lead">{richText(item.text)}</p>
          </div>
        </div>
      );
    case "exam-date":
      return <ExamDatePick id={item.id} rangeId={item.rangeId} value={typeof ctx.answers[item.id] === "string" ? (ctx.answers[item.id] as string) : undefined} hydrated={hydrated} revisit={revisit} onSet={onSet} />;
    case "score-plan":
      return <ScorePlan value={ctx.answers[item.id]} disabled={!hydrated} onChange={(value) => onSet(item.id, value)} />;
    case "card":
      return (
        <Card className="lesson-pop max-w-[90%] !p-4 sm:!p-4">
          {item.title && <h2 className="mb-2 text-body font-semibold">{item.title}</h2>}
          <ul className="space-y-1.5">
            {item.lines.map((line) => (
              <li key={line.text} className="flex items-start gap-2 text-body">
                {line.mark && <Icon name={line.mark === "check" ? "check" : "cross"} size={16} className={cx("mt-0.5 shrink-0", line.mark === "cross" ? "text-fg-muted" : "text-fg")} />}
                {line.mark && <span className="sr-only">{line.mark === "check" ? "To’g’ri:" : "Xato:"}</span>}
                <span>{richText(line.text)}</span>
              </li>
            ))}
          </ul>
        </Card>
      );
    case "score-ladder":
      return (
        <Card className="lesson-pop max-w-[90%] !p-4 sm:!p-4" data-testid="score-ladder">
          {item.title && <h2 className="mb-3 text-body font-semibold">{item.title}</h2>}
          <ol className="space-y-2">
            {item.rows.map((row) => {
              const [num, ...unit] = row.score.split(" ");
              return (
                <li
                  key={row.score}
                  data-goal={row.goal ? "true" : undefined}
                  className={cx("flex items-center gap-3 rounded-tile border-2 px-3 py-2.5", row.goal ? "border-accent bg-accent-soft" : "border-line bg-card")}
                >
                  <span className="flex w-12 shrink-0 flex-col items-center leading-none">
                    <span className="text-heading font-bold">{num}</span>
                    {unit.length > 0 && <span className="mt-1 text-caption font-medium text-fg-muted">{unit.join(" ")}</span>}
                  </span>
                  <span className="min-w-0 flex-1 text-body">
                    {row.goal && <span className="mb-1 block w-fit rounded-full bg-accent px-2.5 py-0.5 text-caption font-semibold text-white">{LADDER_GOAL}</span>}
                    {row.text}
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>
      );
    case "audio":
      return (
        <Card className="lesson-pop max-w-[90%] border border-line !p-4 sm:!p-4" data-testid="audio-card">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-full bg-well text-fg-muted">
              <Icon name="quote" size={16} />
            </span>
            <p className="min-w-0 flex-1 text-label font-medium text-fg-muted">
              {item.speaker ?? "Javob"}
              {item.seconds !== undefined && ` · 0:${String(item.seconds).padStart(2, "0")}`}
            </p>
            {item.listen && <ListenButton text={item.text} />}
          </div>
          <p lang="en" className="mt-2 text-body italic">
            {withBold(item.text)}
          </p>
          {item.listenPhrases && <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Phrase playback">{item.listenPhrases.map((phrase) => <ListenButton key={phrase} text={phrase} label={phrase} />)}</div>}
        </Card>
      );
    case "start":
      return <StartCard mode={item.mode} topic={START_TOPIC} details={item.mode === "example" ? SHERBEK : ctx.details} />;
    case "details-form":
      return <DetailsForm details={ctx.details} onChange={onDetails} />;
    case "chunk":
      return item.chunk === "start" ? null : <ChunkCard chunk={item.chunk === "middle1" ? "middle1" : item.chunk === "middle2" ? "middle2" : "end"} title={item.title} details={ctx.details} extras={ctx.extras} />;
    case "notebook":
      return <NotebookCard part={item.part} details={ctx.details} extras={ctx.extras} />;
    case "extras-form":
      return <ExtrasForm form={item.form} extras={ctx.extras} onChange={onExtras} />;
    case "bridge-map":
      return <BridgeMap ctx={ctx} />;
    case "bridge-map-peek":
      return <BridgeMapPeek ctx={ctx} />;
    case "p12":
      return <Part12View item={item} ctx={ctx} onDone={(result) => item.id && onTaskDone(item.id, result)} onReset={() => item.id && onTaskRetry(item.id)} />;
    case "p11":
      return <Part11View item={item} answers={ctx.answers} finished={ctx.finished} saved={item.id ? ctx.answers[item.id] : undefined} onDone={(result) => item.id && onTaskDone(item.id, result)} onReset={() => item.id && onTaskRetry(item.id)} />;
    case "folded":
      return <details className="lesson-pop max-w-[95%] rounded-tile bg-card p-4" data-testid="folded-middle"><summary className="cursor-pointer text-body font-semibold">{item.label}</summary><p className="mt-3 text-body" lang="en">{item.text}</p></details>;
    case "bridge-attempt":
      return <BridgeAttempt ctx={ctx} enabled={item.id !== "bridge-forgive-attempt" || ctx.answers["bridge-forgive-prep"] === "done"} phrases={item.phrases} onResult={(result) => onTaskDone(item.id, result)} onRetry={() => onTaskRetry(item.id)} />;
    case "flip":
      return (
        <div className="space-y-3">
          <FlipHelp />
          <StartRound
            round={3}
            chunk="end"
            flip
            topic={START_TOPIC}
            details={ctx.details}
            extras={ctx.extras}
            card="b2-part2-trying-and-failing"
            priorPeeks={0}
            initiallyPassed={revisit}
            onPassed={(stats) => onRoundPassed(item, stats)}
          />
        </div>
      );
    case "speak":
      return <SpeakFormula onDone={(passed) => onTaskDone(item.id, passed ? "passed" : "not-passed")} />;
    case "prep":
      return <PrepView cardKey={item.card} ctx={ctx} exam={item.exam} startOnTap={item.startOnTap} mapPeek={item.mapPeek} finishEarly={item.finishEarly} hideHelp={item.hideHelp} onDone={() => onTaskDone(item.id)} />;
    case "practice":
      return (
        <PracticeView
          cardKey={item.card}
          ctx={ctx}
          exam={item.exam}
          onCheck={onCheck}
          onDone={(seconds) => {
            onPractice(item.card, seconds);
            onTaskDone(item.id);
          }}
        />
      );
    case "final-compare":
      return <FinalCompare card={item.card} now={ctx.checks?.[item.card]} before={ctx.lesson6?.first} />;
    case "ladder-text":
      return <LadderText cardKey={item.card} part={item.part} ctx={ctx} />;
    case "role-form":
      return <RoleForm role={ctx.role} onRole={onRole} />;
    case "rules":
      return <RulesView rules={item.set === "part3" ? PART3_RULES : undefined} />;
    case "p3-task":
      return <TaskCard cardId={item.card} title={item.title} highlight={item.highlight} tapWords={item.tapWords} reasons={item.reasons} />;
    case "p3-audio":
      return <RecordingCard audio={item.audio} speaker={item.speaker} text={item.text} seconds={item.seconds} />;
    case "p3-skeleton":
      return <SkeletonCard parts={item.parts} fill={item.fill} audio={item.audio} />;
    case "p3-round":
      return (
        <StartRound
          round={item.round}
          topic={START_TOPIC}
          details={ctx.details}
          card="part3-skeleton"
          priorPeeks={0}
          content={skeletonRound(item.parts, item.round)}
          peekRule
          initiallyPassed={revisit}
          onPassed={(stats) => onP3Round(item, stats)}
        />
      );
    case "p3-reasons":
      return <ReasonsCard example={item.example} />;
    case "p3-map":
      return <AnswerMap map={item.map} />;
    case "p3-my-answer":
      return <MyAnswer cardId={item.card} prep={ctx.answers["p3-4-prep"]} />;
    // The pieces that ask something start again from the top on a screen already done (its messages and task card stay).
    case "p3-build":
      return revisit ? null : <BuildView id={item.id} steps={[item.step1, item.step2]} onDone={(r, f) => onP3Task(item, r, f)} />;
    case "p3-say":
      return revisit ? null : <SayView cardId={item.card} points={item.points} onDone={(r, f) => onP3Task(item, r, f)} />;
    case "p3-prep":
      return revisit ? null : <PrepMinute cardId={item.card} mode={item.mode} onDone={(r, f) => onP3Task(item, r, f)} />;
    case "p3-answer":
      return revisit ? null : <AnswerView cardId={item.card} prep={ctx.answers[item.prep ?? "p3-4-prep"]} mode={item.mode} onDone={(r, f) => onP3Task(item, r, f)} />;
    case "p3-result":
      return <ResultView answer={item.from ? (ctx.answers[item.id] ?? ctx.answers[item.from]) : (ctx.answers["p3-4-result"] ?? ctx.answers["p3-4-answer"])} onChange={(r, f) => !revisit && onP3Task(item, r, f)} />;
    case "p3-compare":
      return <CompareView answer={ctx.answers[item.id] ?? ctx.answers[item.from]} lesson4={ctx.lesson4} onChange={(r, f) => !revisit && onP3Task(item, r, f)} />;
    case "p3-flip": {
      const prep = ctx.answers["p3-4-prep"];
      return revisit ? null : <FlipView side={prep?.startsWith("d") ? "disadvantages" : "advantages"} onDone={(r, f) => onP3Task(item, r, f)} />;
    }
    case "round":
      return (
        <StartRound
          round={item.round}
          chunk={item.chunk}
          topic={START_TOPIC}
          details={ctx.details}
          extras={ctx.extras}
          card="b2-part2-happy-day"
          priorPeeks={(ctx.roundPeeks[1] ?? 0) + (ctx.roundPeeks[2] ?? 0)}
          initiallyPassed={revisit}
          onPassed={(stats) => onRoundPassed(item, stats)}
        />
      );
    case "choice":
      return (
        <div className="lesson-pop space-y-2" role="group" aria-label="Javob variantlari">
          {/* Phone check 11 Dec: say that these are to tap, until the first pick. */}
          {picked === null && !solved && (
            <p className="text-label font-medium text-fg-muted" data-testid={`choice-hint-${item.id}`}>
              {CHOICE_HINT}
            </p>
          )}
          {/* Rule 2: options are shuffled per student (not before hydration, so the server and the browser agree). */}
          {(hydrated && !item.ordered ? shuffleFor(studentSeed(), item.id, item.options) : item.options).map((option) => {
            const faded = wrong.includes(option.id);
            const chosen = picked === option.id;
            const locked = !hydrated || faded || (item.free ? false : item.retry ? solved : picked !== null);
            const marked = chosen && (item.retry || item.reveal);
            return (
              <button
                key={option.id}
                type="button"
                disabled={locked}
                aria-pressed={chosen}
                lang={option.english ? "en" : undefined}
                data-testid={`option-${item.id}-${option.id}`}
                onClick={() => onPick(item, option)}
                className={cx(
                  "rounded-tile border-2 px-4 py-3 text-left text-lead font-medium shadow-sm transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  // Pressed: the card sinks a little, so a tap is felt.
                  "enabled:active:scale-[0.98] enabled:active:bg-well",
                  // One choice style (P1.1-U2): full-width, bordered, the whole card is the target; a row layout looks the same.
                  "w-full",
                  // Right answer: the soft green fill. A pick that only moves on: a grey well. A wrong pick: faded, with the thin amber line.
                  chosen ? "border-accent bg-accent-soft" : faded ? "border-mark bg-card" : "border-fg-subtle bg-card hover:bg-well",
                  faded && "opacity-50",
                  "disabled:cursor-not-allowed",
                )}
              >
                <span className="flex items-center justify-between gap-3">
                  {/* An answer choice, not a text box: the empty circle fills when picked. */}
                  <span
                    aria-hidden="true"
                    data-testid={`option-radio-${option.id}`}
                    className={cx("flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors", chosen ? "border-accent" : "border-fg-subtle")}
                  >
                    {chosen && <span className="check-pop size-2.5 rounded-full bg-accent" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    {option.label}
                    {option.tag && <span className="mt-1 block w-fit rounded-full border border-line bg-card px-2.5 py-0.5 text-caption font-medium text-fg-muted" data-testid={`option-tag-${option.id}`}>{option.tag}</span>}
                  </span>
                  {marked && (item.reveal ? option.correct : true) && <Icon name="check" size={16} className="shrink-0" />}
                </span>
              </button>
            );
          })}
        </div>
      );
  }
}
