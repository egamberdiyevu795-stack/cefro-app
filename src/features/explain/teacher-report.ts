import type { ExamPartId } from "@/domain/speaking/exam-part";
import { focusLessonHref } from "./href";
import { lessonForSignal, type LessonPick } from "./lesson-rule";
import { answerSay, LEVEL_UP_COPY, levelStep, part12Spots, quickWinSay, type SayLine } from "./level-up";
import { REASON, type QuickWin } from "./quick-wins";
import type { Explanation } from "./types";

/*
 * The teacher report (task C, Umid's layout decisions of 20 Dec): what a paid teacher would say after an answer.
 *   - the MAIN problem first, open: one line on what holds the score, the student's own words, one action, the better answer
 *     behind a tap, retry, and a lesson button;
 *   - the other problems below, collapsed (tap to open), each with its own lesson button;
 *   - every lesson button opens the part's course page with that lesson highlighted (21 Dec), never the lesson alone.
 * The words are Umid's approved sentences (quick-win-copy.ts, copy.ts): the first sentence is the problem, the rest the action.
 * The model's own Uzbek advice replaces them only with TEACHER_REPORT_AI_TEXT on (`aiText`). Pure and browser-safe.
 */

export interface ReportItem {
  /** A quick win's id, or "reason:<cap kind>" for a language or structure reason with no quick win. */
  key: string;
  /** What holds the score back: one line. */
  problem: string;
  /** The student's own words; null when there are none (a question not answered at all). */
  quote: string | null;
  /** The one thing to do; null when the approved sentence has no second part. */
  action: string | null;
  lesson: LessonPick;
  /** The part's course page with `lesson` highlighted. */
  lessonHref: string;
}

export interface TeacherReport {
  part: ExamPartId;
  main: ReportItem & {
    /**
     * "Yaxshiroq javob" (23 Dec): the student's own words one score step higher, changes in **bold** (`own`); or, when
     * they said nothing to raise (a skipped question), a short model answer for that question (`model`). Null: none.
     */
    better: string | null;
    betterKind: "own" | "model" | null;
    /** True when the problem and action lines are the model's own Uzbek (TEACHER_REPORT_AI_TEXT). */
    aiText: boolean;
    /** The exact sentences that fix it (level-up.ts), for the page and for Cefro. Empty: no fixed sentence does. */
    say: readonly SayLine[];
  };
  /** The score, the one to aim at now, and the best there is. `next` null: already the best. */
  score: { band: number; next: number | null; max: number };
  /** Only the level holds the score and we know what the next one needs. */
  levelUp: boolean;
  /** `levelUp` only: the result page's own two lines (what is missing, and what the sentences are for). */
  missing: { title: string; text: string } | null;
  /** What they already say at the next level (Part 1.2's four places): praised, never taught again. */
  praise: readonly string[];
  /** False: no lesson teaches the sentences in `say`, so none is offered. */
  lessonFits: boolean;
  /** The other problems, collapsed: at most `MAX_OTHERS`. */
  others: ReportItem[];
  /** No quick win: the task was done as the exam asks, and the main problem is the level (QUICK_WIN_UI.none says so). */
  taskDone: boolean;
}

export const MAX_OTHERS = 2;

/**
 * The student's own answer one step up when the AI wrote one; a model answer only when there is nothing of theirs to raise
 * (no quote: a skipped question). An answer of theirs with no AI rewrite (scored before 23 Dec) gets no button: a full
 * model answer in its place is what Umid ruled out.
 */
function betterOf(stored: string | undefined, quote: string | null, modelAnswer: string | null): { text: string; kind: "own" | "model" } | null {
  if (stored) return { text: stored, kind: "own" };
  if (!quote && modelAnswer) return { text: modelAnswer, kind: "model" };
  return null;
}

function usable(r: Explanation["reasons"][number], band: number): boolean {
  return !(r.kind === "questions" && !r.rule && band > 0);
}

/** "First sentence. The rest." → problem + action. A sentence ends at ". " / "! " / "? " (not inside 'quotes…'). */
export function splitSentence(text: string): { problem: string; action: string | null } {
  const t = text.trim();
  const m = /^(.+?[.!?])\s+(?=[A-ZÀ-ÿ‘’'“"O‘G‘])(.+)$/su.exec(t);
  return m ? { problem: m[1].trim(), action: m[2].trim() } : { problem: t, action: null };
}

function lessonOf(e: Explanation, q: Pick<QuickWin, "id" | "question"> | null): LessonPick {
  const exact = q ? lessonForSignal(e.analysis.part, q.id, q.question) : null;
  return exact ?? e.lessons[0];
}

function itemOfQuickWin(e: Explanation, q: QuickWin, demo: boolean): ReportItem {
  const { problem, action } = splitSentence(q.text);
  const lesson = lessonOf(e, q);
  return { key: `${q.id}:${q.question ?? 0}`, problem, quote: q.quote, action, lesson, lessonHref: focusLessonHref(e.analysis.part, lesson.step, demo) };
}

/**
 * The report for one scored part, or null when there is nothing to fix (the part is on target and has no quick win) or no
 * lesson to point at. `aiText`: show the model's stored Uzbek advice for the main problem when there is one.
 */
export function teacherReportOf(e: Explanation, options: { demo?: boolean; aiText?: boolean } = {}): TeacherReport | null {
  const demo = options.demo ?? false;
  if (e.lessons.length === 0) return null;
  const stored = e.storedQuickWins;
  const reasonFor = (cap: string) => e.reasons.find((r) => r.kind === cap) ?? null;
  let main: ReportItem;
  let say: readonly SayLine[] = [];
  let levelUp = false;
  let missing: TeacherReport["missing"] = null;
  let praise: readonly string[] = [];
  let lessonFits = true;
  const { band, bandMax } = e.analysis;
  const next = e.title?.above ?? null;
  let better: { text: string; kind: "own" | "model" } | null;
  if (e.quickWins.length > 0) {
    const q = e.quickWins[0];
    main = itemOfQuickWin(e, q, demo);
    // Part 1: the skipped question itself, not a rule about skipping; the answer formula only for one who never gave a reason.
    const skipped = q.id === "QW-2-MISSQ" && (q.part === "1.1" || q.part === "1.2");
    const ask = skipped ? e.reasons.find((r) => r.kind === "questions" && r.question === q.question)?.fix : undefined;
    if (ask) main = { ...main, action: ask };
    const knowsReason = q.id === "QW-2-MISSQ" && q.part === "1.1" && REASON.test(e.transcript ?? "");
    const words = knowsReason ? null : quickWinSay(q.id, e.analysis.facts.languageLevel) ?? (q.id === "QW-2-MISSQ" ? answerSay(e.analysis.part, q.question ?? null) : null);
    say = words ? [words] : [];
    better = betterOf(stored?.better, q.quote, reasonFor(q.cap)?.modelAnswer ?? null);
  } else if (e.reasons.some((x) => usable(x, e.analysis.band))) {
    // "3 of 3 answered" but a questions cap has no honest line without a quick win to say why: the next reason leads.
    const r = e.reasons.find((x) => usable(x, e.analysis.band))!;
    // A language problem goes to the lesson that teaches the language (Part 2: the middle), never back to "answer the 3 questions".
    const lesson = (r.kind === "language" ? lessonForSignal(e.analysis.part, "grammar_range") : null) ?? e.lessons[0];
    main = { key: `reason:${r.kind}`, problem: r.rule ?? r.fix, quote: r.quote?.text ?? null, action: r.rule ? r.fix : null, lesson, lessonHref: focusLessonHref(e.analysis.part, lesson.step, demo) };
    better = betterOf(stored?.better, r.quote?.text ?? null, r.modelAnswer);
    const step = r.kind === "language" ? levelStep(e.analysis.part, e.analysis.facts.languageLevel) : null;
    if (step && next !== null) {
      // A mistake they repeated is not what the next level asks for: the sentences are.
      main = { ...main, problem: LEVEL_UP_COPY.problem(step.from, next), quote: null, action: LEVEL_UP_COPY.action(step.to) };
      const spots = e.analysis.part === "1.2" && e.analysis.facts.languageLevel === "B1" ? part12Spots(e.transcript) : null;
      say = spots?.say ?? step.say;
      praise = spots?.praise ?? [];
      levelUp = true;
      const { onTopic, questionCount } = e.analysis.facts;
      const answered = Boolean(questionCount) && (onTopic ?? 0) >= (questionCount ?? 0);
      missing = {
        title: LEVEL_UP_COPY.missing(next),
        text: spots && say.length === 0 ? LEVEL_UP_COPY.allSaid : LEVEL_UP_COPY.why({ answered, to: spots ? "B2" : step.to, say: say.length, part: e.analysis.part }),
      };
      lessonFits = step.inLessons !== false;
    } else if (r.kind === "questions") {
      const words = answerSay(e.analysis.part, r.question ?? null);
      say = words ? [words] : [];
    }
  } else {
    return null;
  }
  const aiText = Boolean(options.aiText && stored?.advice);
  if (aiText && stored?.advice) main = { ...main, problem: stored.advice.blocker, action: stored.advice.action };
  const others = e.quickWins.slice(1, 1 + MAX_OTHERS).map((q) => itemOfQuickWin(e, q, demo));
  // The approved "you did everything the exam asks" line only when the main problem is the language itself.
  const taskDone = e.quickWins.length === 0 && main.key === "reason:language";
  return { part: e.analysis.part, main: { ...main, better: better?.text ?? null, betterKind: better?.kind ?? null, aiText, say }, score: { band, next, max: bandMax }, levelUp, missing, praise, lessonFits, others, taskDone };
}

/** A quick win's approved line often holds its English words already: then no sentence card repeats them. */
export const sayOf = (report: TeacherReport) => (report.levelUp || !/['‘“]\p{L}/u.test(report.main.action ?? "") ? report.main.say : []);

/**
 * The full mock's report: the main problem of the part with the biggest point gain (or, with no quick win anywhere, the part
 * furthest below its target), open; each other part's own main problem below it, collapsed, named by its part. Every lesson
 * button opens that part's course page.
 */
export function mockTeacherReportOf(
  parts: readonly { part: ExamPartId; explanation: Explanation | null }[],
  mainPart: ExamPartId | null,
  options: { demo?: boolean; aiText?: boolean; partLabel?: (part: ExamPartId) => string } = {},
): TeacherReport | null {
  const label = options.partLabel ?? ((p: ExamPartId) => `Part ${p}`);
  const reports = parts.flatMap((p) => {
    const r = p.explanation ? teacherReportOf(p.explanation, options) : null;
    return r ? [r] : [];
  });
  if (reports.length === 0) return null;
  const main = reports.find((r) => r.part === mainPart) ?? reports[0];
  const others = reports.filter((r) => r !== main).map((r): ReportItem => ({ ...r.main, key: `${r.part}:${r.main.key}`, problem: `${label(r.part)} · ${r.main.problem}` }));
  return { ...main, others };
}
