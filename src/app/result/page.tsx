import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cx, styles } from "@/components/ds";
import { getSpeakingTask } from "@/content/speaking";
import { FEATURE_FLAGS, allFlags, type FeatureFlags } from "@/config/features";
import { toPublicTask } from "@/domain/speaking/task";
import { demoYourTeacher } from "@/server/demo/demo-mock";
import { demoAttemptView, demoResultHref, demoResultSource, demoResultSpec } from "@/server/demo/demo-data";
import { isMockQuery, withMock } from "@/features/demo/demo-mode";
import { lessonForResult, lessonHref, type LessonSource } from "@/features/lessons/choose";
import { ComparisonResult, type ComparedAttempt } from "@/features/result/comparison";
import { isMultilevel } from "@/domain/evaluation/stored";
import type { AttemptView } from "@/domain/speaking/attempt";
import { AutoAdvance } from "@/features/result/AutoAdvance";
import { DEFAULT_ANCHOR, FIXTURE_ANCHORS, RESULT_STATES, describeMock, mockResultHref, mockResultSource, selectMock, shownAttempt, type MockSelection } from "@/features/result/mock-data";
import { FailedResult, NotScoredResult, ScoredResult, ScoringResult, type FixLesson } from "@/features/result/sections";
import { AppShell } from "@/features/shell/AppShell";
import { practiceHref } from "@/features/speaking-practice/lib/practice-flow";
import { resultPageState, type ResultSource } from "@/features/result/view-model";
import { getSpeakingRubric } from "@/server/evaluation/rubrics";

export const metadata: Metadata = { title: "Natijangiz" };

/*
 * Design prototype of the result page. Mock data only: saved live evaluator outputs (test/fixtures/live-3.6-flash,
 * gemini-3.6-flash, not the production model), passed through the same view model real attempts will use
 * (features/result/view-model.ts). No provider is called.
 *
 * Switches: ?anchor=<fixture id> (&run=1..3), ?state=scored|scoring|too-short|no-speech|retry, ?flags=off,
 * &from=<fixture id>&fromRun=1..3 (the attempt a retry comes from), &next=1 ("Baholanmoqda…" opens the result by itself).
 * These show "Advice from someone", the task of the saved runs.
 *
 * ?demo=<demo key> (mock mode's demo results, server/demo/demo-data.ts): a demo attempt's result, or the result of
 * a mock practice, for ITS OWN task, produced by the mock evaluator. &state=scoring&next=1: its "Baholanmoqda…" first.
 *
 * Only with ?mock=1: a bare /result or /result?demo=… (no mock mode, e.g. an old link or a guessed address) is
 * the not-found screen, so a student never sees saved demo results as if they were theirs. Real attempts live at
 * /result/[attemptId]. Every link on this page keeps ?mock=1 (mock mode), so the loop
 * can be clicked through without API keys or a database: "Shu maqsad bilan qayta urinish" opens the practice page's mock mode
 * with this attempt (a saved run) as the one being retried; the navigation and "Bosh sahifa" open the demo dashboard.
 */
export default async function ResultPage(props: PageProps<"/result">) {
  const query = await props.searchParams;
  const flags: FeatureFlags = query.flags === "off" ? allFlags(false) : FEATURE_FLAGS;
  // Demo results are mock mode only: a bare /result?demo=… (no ?mock=1) is the not-found screen, so normal use never
  // shows a made-up answer.
  if (!isMockQuery(query)) notFound();
  const demoKey = typeof query.demo === "string" ? query.demo : null;
  if (demoKey) {
    return demoResult({
      demoKey,
      scoring: query.state === "scoring",
      next: query.next === "1",
      flags,
      teacher: query.teacher === "1",
      // Opened from Part 2 lesson 8 (the retest): the entry-test comparison, the lesson lines used and the finish link.
      lesson8: query.lesson === "8",
      compareEntry: query.compare === "entry",
    });
  }
  const selection = selectMock(query);

  const speakingTask = getSpeakingTask("b2-part2-advice-from-someone");
  if (!speakingTask) notFound();
  const task = toPublicTask(speakingTask);
  const source = mockResultSource(selection, task, getSpeakingRubric(speakingTask).config);
  const state = resultPageState(source);

  const shown = shownAttempt(selection);
  const lesson = fixLesson(source, { anchor: shown.anchor, run: shown.run });
  const retryHref = practiceHref(task.id, { mock: true, retry: shown.anchor, run: shown.run });
  const recordHref = practiceHref(task.id, { mock: true, ...(selection.from ? { retry: selection.from.anchor, run: selection.from.run } : {}) });

  return (
    <AppShell flags={flags} account="mock" back={{ href: "/history?mock=1", label: "Tarix" }}>
      {state.kind === "scored" ? (
        <ScoredResult explain quickWins view={state.view} task={task} retryHref={retryHref} lesson={lesson} demo helpful={{ demo: true }} />
      ) : state.kind === "scoring" ? (
        <ScoringResult state={state} demo />
      ) : state.kind === "not_scored" ? (
        <NotScoredResult state={state} recordHref={recordHref} demo />
      ) : (
        <FailedResult state={state} recordHref={recordHref} demo />
      )}
      {state.kind === "scoring" && selection.next && <AutoAdvance href={mockResultHref(selection)} />}
      <PrototypeSwitches selection={selection} />
    </AppShell>
  );
}

/** A demo result of mock mode, for its own task: a demo attempt, or the result of a mock practice. */
async function demoResult({
  demoKey,
  scoring,
  next,
  flags,
  teacher,
  lesson8,
  compareEntry,
}: {
  demoKey: string;
  scoring: boolean;
  next: boolean;
  flags: FeatureFlags;
  teacher: boolean;
  lesson8: boolean;
  compareEntry: boolean;
}) {
  const spec = demoResultSpec(demoKey);
  const source = await demoResultSource(demoKey, { scoring });
  if (!spec || !source) notFound();
  const state = resultPageState(source);
  const task = toPublicTask(spec.task);
  const lesson = fixLesson(source, { demo: demoKey });
  // "Shu maqsad bilan qayta urinish": a retry of this result. "Qayta yozib olish": the same practice again (a retry stays a retry).
  const retryHref = practiceHref(task.id, { mock: true, retry: demoKey });
  const recordHref = practiceHref(task.id, { mock: true, ...(spec.previous ? { retry: spec.previous } : {}) });
  // `teacher=1`: the demo teacher has rated this result (one band above the app's): "Your teacher: B2" beside CEFRO's band.
  const yourTeacher = teacher && state.kind === "scored" ? demoYourTeacher(state.view.band, source.bandLabels) : null;
  // The demo student's first (entry) test is their oldest Part 2 demo attempt.
  const resultHref = withMock(`/result?${new URLSearchParams({ demo: demoKey, ...(lesson8 ? { lesson: "8" } : {}) })}`);
  if (lesson8 && compareEntry) {
    const [entry, now] = await Promise.all([demoAttemptView(ENTRY_DEMO), demoAttemptView(demoKey)]);
    const before = entry && comparedOf(entry);
    const after = now && comparedOf(now);
    if (before && after) {
      return (
        <AppShell flags={flags} account="mock" back={{ href: "/history?mock=1", label: "Tarix" }}>
          <ComparisonResult
            before={before}
            after={after}
            taskTitle={task.title}
            onRetry={retryHref}
            onBack={resultHref}
            labels={{ before: "Birinchi test", after: "Qayta test", heading: "Darslardan oldin va keyin" }}
          />
        </AppShell>
      );
    }
  }
  const retest = lesson8
    ? { homeHref: withMock("/dashboard"), onCompareEntry: withMock(`/result?${new URLSearchParams({ demo: demoKey, lesson: "8", compare: "entry" })}`) }
    : null;
  return (
    <AppShell flags={flags} account="mock" back={{ href: "/history?mock=1", label: "Tarix" }}>
      {state.kind === "scored" ? (
        <ScoredResult explain quickWins view={state.view} task={task} retryHref={retryHref} lesson={lesson} demo yourTeacher={yourTeacher} helpful={{ demo: true }} retest={retest} />
      ) : state.kind === "scoring" ? (
        <ScoringResult state={state} demo />
      ) : state.kind === "not_scored" ? (
        <NotScoredResult state={state} recordHref={recordHref} demo />
      ) : (
        <FailedResult state={state} recordHref={recordHref} demo />
      )}
      {state.kind === "scoring" && next && <AutoAdvance href={lesson8 ? resultHref : demoResultHref(demoKey)} />}
    </AppShell>
  );
}

/** The demo student's first (entry) test: their oldest Part 2 demo attempt. */
const ENTRY_DEMO = "demo-1";

/** A stored, multilevel-scored attempt as the comparison reads it. */
function comparedOf(attempt: AttemptView): ComparedAttempt | null {
  const evaluation = attempt.evaluation;
  if (!evaluation || !isMultilevel(evaluation.result)) return null;
  return {
    attemptNumber: attempt.attemptNumber,
    result: evaluation.result,
    metrics: attempt.metrics,
    methodology: `${evaluation.meta.evaluatorVersion}|${evaluation.meta.rubricVersion}`,
    transcript: attempt.transcript?.text ?? "",
  };
}

/** "Qanday qilishni o’rganing" on the Biggest fix: the approved lesson for this result, in mock mode; null when none matches. */
function fixLesson(source: ResultSource, from: LessonSource): FixLesson | null {
  const lesson = source.evaluation ? lessonForResult(source.evaluation.result) : null;
  return lesson ? { href: lessonHref(lesson, from, { mock: true }), title: lesson.title } : null;
}

/** Demo results whose biggest fix has a lesson (one per approved lesson), for the strip under the prototype. */
const LESSON_DEMOS: readonly [string, string][] = [
  ["demo-5", "Javobsiz savol (A tradition)"],
  ["bare.b2-part2-advice-from-someone", "Quruq javob"],
  ["picture.b2-part2-advice-from-someone", "Faqat rasm"],
];

/** Quiet strip under the page: which mock is on screen, and links to the others. Not part of the design. */
function PrototypeSwitches({ selection }: { selection: MockSelection }) {
  const link = (params: Record<string, string>, label: string, active: boolean) => (
    <Link
      key={label}
      href={withMock(`/result?${new URLSearchParams(params)}`)}
      aria-current={active ? "page" : undefined}
      className={cx("inline-flex min-h-6 items-center text-caption", active ? "font-semibold text-fg" : "text-fg-muted underline hover:text-fg", styles.FOCUS_RING)}
    >
      {label}
    </Link>
  );
  return (
    <aside aria-label="Prototip ma’lumoti" className="mt-8 border-t border-line pt-3">
      <p className="text-caption text-fg-muted">
        Prototype · mock data: {describeMock(selection)}
      </p>
      <p className="mt-1 flex flex-wrap gap-x-3">
        {FIXTURE_ANCHORS.map((anchor) => link({ anchor }, anchor, selection.state === "scored" && selection.anchor === anchor))}
      </p>
      <p className="flex flex-wrap gap-x-3">
        {RESULT_STATES.filter((s) => s !== "scored").map((state) => link({ anchor: DEFAULT_ANCHOR, state }, state, selection.state === state))}
      </p>
      <p className="flex flex-wrap gap-x-3">
        <span className="inline-flex min-h-6 items-center text-caption text-fg-muted">Dars bilan:</span>
        {LESSON_DEMOS.map(([demo, label]) => link({ demo }, label, false))}
      </p>
    </aside>
  );
}
