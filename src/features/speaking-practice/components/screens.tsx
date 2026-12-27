import { LEVEL_UP_COPY } from "@/features/explain/level-up";
import { PhraseText } from "@/features/explain/PhraseText";
import Image from "next/image";
import Link from "next/link";
import { Card, CardHeader, Icon, PillAction, PillButton, ScoringLabel, TimeRing, PageTitle, cx, styles } from "@/components/ds";
import { introBody } from "@/content/speaking/part-intro-audio";
import { COST_COPY, CREDITS_COPY } from "@/content/copy/uz";
import { RECORDING_LOCKED_MESSAGE, type RecordingLock } from "@/domain/consent";
import type { AttemptSummary } from "@/domain/speaking/attempt";
import type { PublicSpeakingTask } from "@/domain/speaking/task";
import type { RecorderErrorKind } from "../hooks/useAudioRecorder";
import { formatClock, formatDateTime, formatDuration } from "../lib/format";
import type { RetryGoal } from "../lib/practice-flow";
import { MicCheck } from "./MicCheck";

/*
 * The Part 2 practice screens on the design system: brief, preparation, recording, and the microphone states.
 * Presentational only: PracticeExperience owns the recorder, timers, upload and evaluation and passes values in.
 * One black (primary) button per screen: "Tayyorlanishni boshlash" (brief), none while preparing ("Hozir gapirishni boshlash" is
 * quiet), "Tugatish" (recording), "Gapirishda davom eting" while the early-finish warning is open, "Qayta urinish" for a microphone
 * problem.
 *
 * Phone: the step card first (title or timer, goal, the action), then the questions and the picture.
 * Desktop: [questions and picture] | [step card].
 */

/** Two columns on desktop; on phones the step card (second child) comes first. */
export function PracticeLayout({ task, step, below }: { task: React.ReactNode; step: React.ReactNode; below?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,0.62fr)] lg:items-start">
      {/* The "your questions come later" card is as tall as the task beside it: no half-empty column. */}
      <div className="order-2 lg:order-none lg:has-[[data-testid=questions-hidden]]:self-stretch">{task}</div>
      <div className="order-1 flex flex-col gap-4 lg:order-none">
        {step}
        {below}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------------------------- task and goal cards */

/**
 * The questions and the picture, on every screen. The picture sits beside the questions when the card is wide enough
 * (a container query on the card), otherwise above them; `questionsFirst` puts the questions above it instead on a
 * narrow card (preparation and recording, where the questions matter most).
 */
export function TaskCard({ task, questionsFirst = false }: { task: PublicSpeakingTask; questionsFirst?: boolean }) {
  return (
    <Card aria-labelledby="questions-title" className="@container">
      <CardHeader id="questions-title" title={`Barcha ${task.prompts.length} ta savolga javob bering`} />
      <div data-testid="task-picture-layout" className="flex flex-col gap-5 @xl:flex-row @xl:items-start">
        <ol className={cx("min-w-0 flex-1 space-y-4 @xl:order-2", questionsFirst ? "order-1" : "order-2")}>
          {task.prompts.map((prompt, i) => (
            <li key={prompt} className="flex gap-3">
              <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-well text-label font-semibold text-fg">
                {i + 1}
              </span>
              <span className="pt-0.5 text-body text-fg">
                <span className="sr-only">{i + 1}-savol: </span>
                {prompt}
              </span>
            </li>
          ))}
        </ol>
        {task.picture && (
          <figure data-testid="task-picture" className={cx("w-full max-w-sm shrink-0 @xl:order-1 @xl:w-56 @3xl:w-64", questionsFirst ? "order-2" : "order-1")}>
            <Image
              src={task.picture.src}
              alt={task.picture.alt}
              width={task.picture.width}
              height={task.picture.height}
              priority
              className="h-auto w-full rounded-tile bg-well"
            />
            <figcaption className="mt-2 text-caption text-fg-muted">Rasmni tasvirlashingiz shart emas</figcaption>
          </figure>
        )}
      </div>
    </Card>
  );
}

/**
 * The brief of a first practice (Parts 2 and 3), in place of the task: as in the exam, the student meets the questions
 * only when the part starts, so the minute of preparation is the only planning time. A retry shows the task (the student
 * is fixing one thing in an answer they already gave).
 */
export function QuestionsHiddenCard({ title, body }: { title: string; body: string }) {
  return (
    <Card aria-labelledby="hidden-title" data-testid="questions-hidden" className="lg:flex lg:h-full lg:items-center lg:justify-center">
      <div className="flex flex-col items-center px-2 py-6 text-center">
        <span className="inline-flex size-11 items-center justify-center rounded-full bg-well text-fg">
          <Icon name="eyeOff" size={20} />
        </span>
        <h2 id="hidden-title" className="mt-4 text-title font-medium text-fg">
          {title}
        </h2>
        <p className="mt-1 max-w-sm text-body text-fg-muted">{body}</p>
      </div>
    </Card>
  );
}

/**
 * What to do better, on every screen of a retry: "Maqsadingiz: …" (`withCheck`: how they will know it worked, brief only) and
 * the sentences to memorise (27 Dec), which are gone while the student speaks: they are learnt, not read out. When only the
 * language level held the score, the sentences are the whole goal.
 */
export function GoalCard({ goal, withCheck = false, speaking = false, className }: { goal: RetryGoal; withCheck?: boolean; /** Recording now. */ speaking?: boolean; className?: string }) {
  const say = speaking ? [] : (goal.say ?? []);
  if (goal.sayIsGoal && speaking) return null;
  return (
    <div role="note" aria-label="Maqsadingiz" data-testid="goal-card" className={className}>
      {!goal.sayIsGoal && (
        <div className="rounded-tile bg-well p-3">
          <p className="text-body text-fg">
            <span className="font-semibold">Maqsadingiz:</span> {goal.objective}
          </p>
          {withCheck && goal.check && <p className="mt-1 text-label text-fg-muted">Natija berganini shundan bilasiz: {goal.check}</p>}
        </div>
      )}
      {say.length > 0 && (
        <ul className={cx("divide-y divide-line", goal.sayIsGoal && "border-t border-line")} data-testid="goal-say">
          {say.map((line) => (
            <li key={line.pattern} className="py-4">
              <p className="text-label font-medium text-fg-muted first-letter:uppercase">{line.where}</p>
              <PhraseText line={line} className="mt-1.5 text-title leading-[1.9rem]" />
            </li>
          ))}
        </ul>
      )}
      {say.length > 0 && withCheck && <p className="text-label text-fg-muted">{LEVEL_UP_COPY.hiddenLater}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------------------ brief */

/**
 * Brief: the task, its timings, the goal of a retry, the grey "Mikrofonni tekshirish" (3 s, played back, never uploaded), and
 * the black "Tayyorlanishni boshlash" (or a microphone state).
 */
export function BriefCard({
  task,
  goal,
  onStart,
  onDropGoal,
  microphone,
  ready = true,
}: {
  task: PublicSpeakingTask;
  goal: RetryGoal | null;
  onStart: () => void;
  /**
   * False until the page's scripts have run: the buttons are disabled until then. Before that a tap on them did
   * nothing at all (no microphone prompt, no sign), on a slow connection for several seconds.
   */
  ready?: boolean;
  /** Retry only: practise the task without the goal. */
  onDropGoal?: () => void;
  /** Shown instead of the start button while the microphone is being asked for, or when it can't be used. */
  microphone?: React.ReactNode;
}) {
  return (
    <Card aria-labelledby="task-title">
      <p className="text-caption text-fg-muted">
        Speaking · Part {task.part} · {goal ? "Qayta urinish" : "Mashq"}
      </p>
      <PageTitle id="task-title" className="mt-1">
        {task.title}
      </PageTitle>
      <p className="mt-3 text-body text-fg">{task.question}</p>

      <dl className="mt-5 grid grid-cols-2 gap-2">
        <Timing label="Tayyorlaning" seconds={task.preparationSeconds} />
        <Timing label="Gapiring" seconds={task.speakingSeconds} />
      </dl>
      {goal && <GoalCard goal={goal} withCheck className="mt-2" />}

      <div className="mt-6 border-t border-line pt-5">
        {microphone ?? (
          <>
            <div className="mb-5">
              <MicCheck ready={ready} />
            </div>
            <PillAction size="lg" icon="mic" onClick={onStart} disabled={!ready} className="w-full sm:w-auto disabled:cursor-wait">
              Tayyorlanishni boshlash
            </PillAction>
            <p className="mt-3 text-label text-fg-muted">
              Avval mikrofondan foydalanishga ruxsat so’raymiz. Tayyorlanish tugagach, yozib olish o’zi boshlanadi.
            </p>
            {onDropGoal && (
              <button
                type="button"
                onClick={onDropGoal}
                disabled={!ready}
                className={cx("mt-3 inline-flex min-h-11 items-center text-label text-fg-muted underline hover:text-fg disabled:cursor-wait", styles.FOCUS_RING)}
              >
                Maqsadsiz mashq qilish
              </button>
            )}
          </>
        )}
      </div>
    </Card>
  );
}

function Timing({ label, seconds }: { label: string; seconds: number }) {
  return (
    <div className="rounded-tile bg-well px-3 py-2.5">
      <dt className="text-caption text-fg-muted">{label}</dt>
      <dd className="text-title font-medium text-fg">{formatDuration(seconds)}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------ recording lock */

const LOCK_TITLE: Record<RecordingLock, string> = {
  guest: "Javob yozib olish uchun kiring",
  waiting: "Yozib olish hozircha yopiq",
  withdrawn: "Yozib olish yopiq",
  no_mocks: CREDITS_COPY.noMocksTitle,
  no_retries: CREDITS_COPY.noRetriesTitle,
  mock_needs_account: "Mock uchun hisob kerak",
  practice_limit: CREDITS_COPY.practiceTitle,
  telegram_needed: COST_COPY.telegramTitle,
  scoring_needs_account: COST_COPY.accountTitle,
  ai_paused: COST_COPY.pausedTitle,
  budget_reached: COST_COPY.budgetTitle,
};

/** The access locks (domain/access.ts) ask for access on Telegram; the others are pilot consent. */
const ACCESS_LOCKS: readonly RecordingLock[] = ["practice_limit"];
/** Locks that need an account: "Hisob ochish" and "Kirish". */
const ACCOUNT_LOCKS: readonly RecordingLock[] = ["guest", "mock_needs_account", "scoring_needs_account"];
/** Cost control: nothing to do but wait; lessons stay open. */
const WAIT_LOCKS: readonly RecordingLock[] = ["ai_paused", "budget_reached"];

/** The demo result of mock mode (always mock data; the mock home page's "Namuna natijani ko’rish"). */
export const LOCKED_DEMO_HREF = "/result?demo=demo-5&mock=1";

/**
 * Pilot consent (docs/consent-design.md, "Pilot route"): shown in the brief instead of Check microphone and Start
 * preparation while the caller may not record. Kind and plain, no blame. One black action: "Hisob ochish" for a
 * guest, otherwise "Dars o’qish" (the approved lessons, real content, while they wait). Normal use never offers demo
 * data; mock mode (`?mock=1`) shows "Namuna natijani ko’rish" there instead. Nothing here can unlock recording:
 * only the owner can, with scripts/set-consent.mjs.
 *
 * `lessonsHref`: where "Dars o’qish" goes. The task's own part map when the caller knows the part (lessonsMapHref),
 * otherwise the Darslar tab.
 */
export function RecordingLockedState({ lock, paidPart = null, signInNext, mock = false, lessonsHref = "/lessons" }: { lock: RecordingLock; /** "Part 3": the lock is that part's price (server/access/practice-lock.ts). */ paidPart?: string | null; signInNext: string; mock?: boolean; lessonsHref?: string }) {
  const next = encodeURIComponent(signInNext);
  const keep = (href: string) => (mock ? `${href}${href.includes("?") ? "&" : "?"}mock=1` : href);
  return (
    <div role="status" data-testid="recording-locked" data-lock={lock}>
      <p className="flex items-center gap-2 text-title font-medium tracking-[-0.01em] text-fg">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-well text-fg">
          <Icon name={ACCESS_LOCKS.includes(lock) || lock === "no_mocks" || lock === "no_retries" ? "lock" : "micOff"} size={16} />
        </span>
        {paidPart ? CREDITS_COPY.partPaid(paidPart) : LOCK_TITLE[lock]}
      </p>
      <p className="mt-3 text-body text-fg">{RECORDING_LOCKED_MESSAGE[lock]}</p>
      <p className="mt-2 text-label text-fg-muted">
        {ACCESS_LOCKS.includes(lock) || WAIT_LOCKS.includes(lock) || lock === "no_mocks" || lock === "no_retries" || lock === "mock_needs_account" || lock === "scoring_needs_account" || lock === "telegram_needed"
          ? COST_COPY.waitHint
          : lock === "guest"
          ? "Topshiriqni hozir o’qishingiz mumkin. Yozib olish ochilgach, javoblaringiz hisobingizda saqlanadi."
          : mock
            ? "Kutayotganingizda topshiriqni o’qib, fikr qanday ko’rinishini ko’rishingiz mumkin. Kattalar sifatida sinayapsizmi? Sizni taklif qilgan odamdan so’rang."
            : "Kutayotganingizda topshiriqni va qisqa darsni o’qishingiz mumkin. Kattalar sifatida sinayapsizmi? Sizni taklif qilgan odamdan so’rang."}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {lock === "no_mocks" || lock === "no_retries" ? (
          <>
            <PillButton href={keep("/pricing?sabab=mock")} size="lg" className="w-full sm:w-auto">
              {CREDITS_COPY.seePrices}
            </PillButton>
            <PillButton href={keep(lessonsHref)} variant="quiet" size="lg" icon="book" className="w-full sm:w-auto">
              Dars o’qish
            </PillButton>
          </>
        ) : WAIT_LOCKS.includes(lock) ? (
          <PillButton href={keep(lessonsHref)} size="lg" icon="book" className="w-full sm:w-auto">
            Dars o’qish
          </PillButton>
        ) : lock === "telegram_needed" ? (
          <>
            <PillButton href={keep(mock ? "/telegram" : `/telegram?next=${next}`)} size="lg" className="w-full sm:w-auto">
              {COST_COPY.telegramButton}
            </PillButton>
            <PillButton href={keep(lessonsHref)} variant="quiet" size="lg" icon="book" className="w-full sm:w-auto">
              Dars o’qish
            </PillButton>
          </>
        ) : ACCESS_LOCKS.includes(lock) ? (
          // No answer left (owner, 11 Dec): the plan screen WITH the price is the black button, never a bare jump to the
          // bot; the lessons stay as the second button.
          <>
            <PillButton href={keep("/pricing?sabab=balans")} size="lg" className="w-full sm:w-auto">
              {CREDITS_COPY.seePrices}
            </PillButton>
            <PillButton href={keep(lessonsHref)} variant="quiet" size="lg" icon="book" className="w-full sm:w-auto">
              Dars o’qish
            </PillButton>
          </>
        ) : ACCOUNT_LOCKS.includes(lock) ? (
          <>
            <PillButton href={keep(mock ? "/register" : `/register?next=${next}`)} size="lg" className="w-full sm:w-auto">
              Hisob ochish
            </PillButton>
            <PillButton href={keep(mock ? "/login" : `/login?next=${next}`)} variant="quiet" size="lg" className="w-full sm:w-auto">
              Kirish
            </PillButton>
          </>
        ) : mock ? (
          <PillButton href={LOCKED_DEMO_HREF} size="lg" icon="play" className="w-full sm:w-auto">
            Namuna natijani ko’rish
          </PillButton>
        ) : (
          <PillButton href={keep(lessonsHref)} size="lg" icon="book" className="w-full sm:w-auto">
            Dars o’qish
          </PillButton>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------- preparation and recording */

export function Countdown({ remainingMs, label }: { remainingMs: number; label: string }) {
  return (
    <p>
      <span role="timer" aria-label={`${formatClock(remainingMs)} ${label}`} className="block text-heading leading-none font-semibold tabular-nums tracking-[-0.03em] text-fg">
        {formatClock(remainingMs)}
      </span>
      <span aria-hidden="true" className="mt-1 block text-caption text-fg-muted">
        {label}
      </span>
    </p>
  );
}

/** Preparation: one-minute countdown; "Hozir gapirishni boshlash" (quiet) skips the rest. No black button. */
export function PreparationCard({
  task,
  remainingMs,
  goal,
  onSkip,
}: {
  task: PublicSpeakingTask;
  remainingMs: number;
  goal: RetryGoal | null;
  onSkip: () => void;
}) {
  const totalMs = task.preparationSeconds * 1000;
  return (
    <Card aria-labelledby="step-title">
      <h1 id="step-title" className="text-label font-semibold text-fg">
        Tayyorlanish
      </h1>
      <div className="mt-4 flex items-center gap-4">
        <TimeRing value={1 - remainingMs / totalMs} label="Tayyorlanish vaqti" tone="quiet">
          <Countdown remainingMs={remainingMs} label="tayyorlanish" />
        </TimeRing>
        <p className="min-w-0 flex-1 text-body text-fg">
          Har bir savolga sabab bilan qisqa javob rejalashtiring. Yozib olish 0:00 da o’zi boshlanadi.
        </p>
      </div>
      {goal && <GoalCard goal={goal} className="mt-4" />}
      <div className="mt-5">
        <PillAction size="lg" variant="quiet" icon="mic" onClick={onSkip} className="w-full sm:w-auto">
          Hozir gapirishni boshlash
        </PillAction>
      </div>
    </Card>
  );
}

/**
 * Part 2, between the introduction's chime and the minute of preparation: the examiner reads the task line and its
 * three questions aloud (the task is on screen beside this card). No countdown and no button: as in the exam, the
 * minute starts by itself when the reading ends.
 */
export function QuestionsReadingCard({ goal }: { goal: RetryGoal | null }) {
  return (
    <Card aria-labelledby="step-title" data-testid="part2-questions">
      <p className="flex items-center gap-2 text-label font-semibold text-fg" aria-live="polite">
        <Icon name="play" size={16} className="text-fg-subtle" />
        Tinglash
      </p>
      <h1 id="step-title" className="mt-3 text-label font-semibold text-fg">
        Savollar
      </h1>
      <p className="mt-3 text-body text-fg">Savollarni tinglang. Ularni ekranda o’qishingiz ham mumkin.</p>
      <p className="mt-4 text-label text-fg-muted">Bir daqiqalik tayyorlanish o’qish tugagach o’zi boshlanadi.</p>
      {goal && <GoalCard goal={goal} className="mt-4" />}
    </Card>
  );
}

/**
 * Recording: two-minute countdown, a recording indicator (dot, word and live microphone level, never colour alone),
 * the black "Tugatish". Finishing very early opens a warning in the card first; the recording keeps running meanwhile.
 */
export function RecordingCard({
  task,
  remainingMs,
  level,
  goal,
  earlyWarning,
  onFinish,
  onKeepSpeaking,
  onFinishAnyway,
}: {
  task: PublicSpeakingTask;
  remainingMs: number;
  /** Microphone input level, 0–1. */
  level: number;
  goal: RetryGoal | null;
  /** True while "Finish already?" is open. */
  earlyWarning: boolean;
  onFinish: () => void;
  onKeepSpeaking: () => void;
  onFinishAnyway: () => void;
}) {
  const totalMs = task.speakingSeconds * 1000;
  const elapsedMs = Math.max(0, totalMs - remainingMs);
  return (
    <Card aria-labelledby="step-title">
      {/* The status pill: orange = time is running. */}
      <div className="flex min-h-11 items-center justify-between gap-3 rounded-full bg-well px-4">
        <h1 id="step-title" className="flex items-center gap-2 text-label font-semibold text-time">
          <span aria-hidden="true" className="relative flex size-2.5">
            <span className="absolute inset-0 rounded-full bg-time opacity-40 motion-safe:animate-ping" />
            <span className="relative size-2.5 rounded-full bg-time" />
          </span>
          Yozib olinmoqda
          {elapsedMs < SPEAK_NOW_MS && (
            <span data-testid="speak-now" className="rounded-full bg-card px-2 py-0.5 text-caption font-semibold text-fg">
              Hozir gapiring
            </span>
          )}
        </h1>
        <LevelMeter level={level} />
      </div>
      {/* Announced once when recording starts (after the chime), whether preparation ran out or was skipped. */}
      <p role="status" className="sr-only">
        Yozib olish boshlandi. Gapiring.
      </p>
      {/* The ring sits beside its note, so the three questions stay in sight while the student speaks. */}
      <div className="mt-4 flex items-center gap-4">
        <TimeRing value={elapsedMs / totalMs} label="Gapirish vaqti">
          <Countdown remainingMs={remainingMs} label="qoldi" />
        </TimeRing>
        <p className="min-w-0 flex-1 text-label text-fg-muted">
        Siz gapirdingiz: <span className="font-semibold text-fg tabular-nums">{formatClock(elapsedMs)}</span>. Barcha{" "} {task.prompts.length} ta savolga javob bering va vaqtning ko’p qismidan foydalaning.
        </p>
      </div>
      {goal && <GoalCard goal={goal} speaking className="mt-4" />}
      <div className="mt-5">
        {earlyWarning ? (
          <div role="alert" className="rounded-tile bg-well p-4">
            <p className="text-body font-semibold text-fg">Tugatasizmi? Siz {formatClock(elapsedMs)} gapirdingiz.</p>
            <p className="mt-1 text-body text-fg">
              Part {task.part} javobi taxminan {formatDuration(task.speakingSeconds)} davom etadi. Bunday qisqa javobni baholab bo’lmasligi mumkin. Yozib olish davom etmoqda.
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <PillAction size="lg" icon="mic" onClick={onKeepSpeaking} autoFocus className="w-full sm:w-auto">
                Gapirishda davom eting
              </PillAction>
              <PillAction size="lg" variant="light" icon="stop" onClick={onFinishAnyway} className="w-full sm:w-auto">
                Baribir tugatish
              </PillAction>
            </div>
          </div>
        ) : (
          <PillAction size="lg" icon="stop" onClick={onFinish} className="w-full sm:w-auto">
            Tugatish
          </PillAction>
        )}
      </div>
    </Card>
  );
}

/** How long "Hozir gapiring" stays beside "Yozib olinmoqda" after it starts. */
export const SPEAK_NOW_MS = 4000;

/** Five bars that follow the microphone input, so the student sees it hears them. */
export function LevelMeter({ level }: { level: number }) {
  const lit = Math.round(Math.max(0, Math.min(1, level)) * 5);
  return (
    <span className="flex items-center gap-2">
      <Icon name="mic" size={16} className="text-fg-subtle" />
      <span aria-hidden="true" className="flex h-4 items-end gap-0.5" data-testid="level-meter">
        {[0.35, 0.55, 0.75, 0.9, 1].map((h, i) => (
          <span key={h} className={cx("w-1 rounded-full", i < lit ? "bg-time" : "bg-selected")} style={{ height: `${h * 100}%` }} />
        ))}
      </span>
      <span className="sr-only">Mikrofon yoqilgan</span>
    </span>
  );
}

/**
 * In the brief's action area while a retry (?retry=<id>) loads its goal: no button yet, so preparation can't start
 * without the goal.
 */
export function RetryGoalLoading() {
  return (
    <p role="status" data-testid="retry-goal-loading" className="text-body text-fg-muted">
      Maqsadingiz yuklanmoqda&hellip;
    </p>
  );
}

/**
 * In the brief's action area when a retry's goal could not be loaded (`failed`) or is taking more than about 10
 * seconds (`slow`). Black "Qayta urinish" (loads it again); quiet "Maqsadsiz boshlash" (practises the same task
 * without it, starting preparation at once). Never a dead end.
 */
export function RetryGoalUnavailable({
  reason,
  onTryAgain,
  onStartWithoutGoal,
}: {
  reason: "failed" | "slow";
  onTryAgain: () => void;
  onStartWithoutGoal: () => void;
}) {
  return (
    <div role="alert" data-testid="retry-goal-unavailable" data-reason={reason}>
      <p className="text-body font-semibold text-fg">
        {reason === "failed" ? "Maqsadingizni yuklab bo’lmadi." : "Maqsadingiz yuklanishi juda uzoq davom etyapti."}
      </p>
      <p className="mt-1 text-body text-fg">Qayta urinib ko’ring yoki bu topshiriqni maqsadsiz mashq qiling.</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <PillAction size="lg" icon="retry" onClick={onTryAgain} className="w-full sm:w-auto">
          Qayta urinish
        </PillAction>
        <PillAction size="lg" variant="quiet" icon="mic" onClick={onStartWithoutGoal} className="w-full sm:w-auto">
          Maqsadsiz boshlash
        </PillAction>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------------ microphone */

export type MicrophoneStateKind = "asking" | RecorderErrorKind;

/**
 * The microphone states. Asking: the browser's permission prompt is open, nothing to press here. Denied: how to turn
 * it back on (computer, iPhone, Android), then the black "Qayta urinish". No microphone: connect one, then "Qayta urinish".
 */
export function MicrophoneState({ kind, onRetry }: { kind: MicrophoneStateKind; onRetry: () => void }) {
  const retry = (
    <PillAction size="lg" icon="retry" onClick={onRetry} className="mt-5 w-full sm:w-auto">
      Qayta urinish
    </PillAction>
  );
  const head = (title: string, icon: "mic" | "micOff") => (
    <div className="flex items-center gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-well text-fg">
        <Icon name={icon} size={20} />
      </span>
      <h2 className="text-title font-medium tracking-[-0.01em] text-fg">{title}</h2>
    </div>
  );

  switch (kind) {
    case "asking":
      return (
        <div role="status" data-testid="microphone-state" data-state="asking">
          {head("Mikrofonga ruxsat bering", "mic")}
          <p className="mt-3 text-body text-fg">
            Brauzeringiz mikrofondan foydalanishga ruxsat so’rayapti. Tanlang: <span className="font-semibold">Ruxsat berish</span>. Yoqilishi bilan tayyorlanish boshlanadi.
          </p>
          <p className="mt-2 text-label text-fg-muted">So’rov ko’rinmayaptimi? Manzil satridan mikrofon belgisini qidiring.</p>
        </div>
      );
    case "permission_denied":
      return (
        <div role="alert" data-testid="microphone-state" data-state="denied">
          {head("Mikrofonga ruxsat bloklangan", "micOff")}
          <p className="mt-3 text-body text-fg">Javobingizni yozib olish uchun CEFRO’ga mikrofon kerak. Uni yoqib, qayta urinib ko’ring.</p>
          <FixRows>
            <FixRow device="Kompyuterda">
              Manzil satrining chap tomonidagi qulf yoki sozlamalar belgisini tanlang, o’rnating: <span className="font-semibold">Mikrofon</span> →{" "}
              <span className="font-semibold">Ruxsat berish</span>, so’ralsa sahifani yangilang.
            </FixRow>
            <FixRow device="iPhone yoki iPad (Safari)">
              Bosing: <span className="font-semibold">aA</span> belgisini manzil satrida bosing › Veb-sayt sozlamalari › Mikrofon › Ruxsat berish.
            </FixRow>
            <FixRow device="Android (Chrome)">
              Manzil satrining chap tomonidagi sozlamalar belgisini bosing › Ruxsatlar › Mikrofon › Ruxsat berish.
            </FixRow>
          </FixRows>
          {retry}
        </div>
      );
    case "no_microphone":
      return (
        <div role="alert" data-testid="microphone-state" data-state="none">
          {head("Mikrofon topilmadi", "micOff")}
          <p className="mt-3 text-body text-fg">
            Quloqchin yoki mikrofon ulang yoki CEFRO’ni telefoningizda oching. Ulangan bo’lsa, ovozi o’chirilmagani va boshqa ilova ishlatmayotganini tekshiring.
          </p>
          {retry}
        </div>
      );
    case "unsupported":
      return (
        <div role="alert" data-testid="microphone-state" data-state="unsupported">
          {head("Bu brauzer yozib ololmaydi", "micOff")}
          <p className="mt-3 text-body text-fg">CEFRO’ni Chrome, Edge, Firefox yoki Safari’ning yangi versiyasida oching.</p>
        </div>
      );
    case "recorder_failed":
      return (
        <div role="alert" data-testid="microphone-state" data-state="failed">
          {head("Yozib olish kutilmaganda to’xtadi", "micOff")}
          <p className="mt-3 text-body text-fg">Mikrofonda xato yuz berdi. Tekshirib, qayta urinib ko’ring.</p>
          {retry}
        </div>
      );
  }
}

/** The student's own device first and open; the other two wait behind one line (26 Dec: a phone was shown the computer's steps first). */
function FixRows({ children }: { children: React.ReactElement[] }) {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const own = /Android/i.test(ua) ? 2 : /iPhone|iPad|iPod/i.test(ua) ? 1 : 0;
  return (
    <>
      <dl className="mt-4 border-y border-line">{children[own]}</dl>
      <details className="group">
        <summary className={cx("flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-label text-fg-muted hover:text-fg [&::-webkit-details-marker]:hidden", styles.FOCUS_RING)}>
          <Icon name="chevronDown" size={16} className="transition-transform group-open:rotate-180" />
          Boshqa qurilmada
        </summary>
        <dl className="divide-y divide-line border-t border-line">{children.filter((_, i) => i !== own)}</dl>
      </details>
    </>
  );
}

function FixRow({ device, children }: { device: string; children: React.ReactNode }) {
  return (
    <div className="py-3">
      <dt className="text-label font-semibold text-fg">{device}</dt>
      <dd className="mt-0.5 text-body text-fg">{children}</dd>
    </div>
  );
}

/** A microphone problem after the brief (preparation, recording): on its own card. */
export function MicrophoneCard({ kind, onRetry }: { kind: MicrophoneStateKind; onRetry: () => void }) {
  return (
    <Card>
      <MicrophoneState kind={kind} onRetry={onRetry} />
    </Card>
  );
}

/** The browser returned no audio after Finish. */
export function NothingRecordedCard({ onRecordAgain }: { onRecordAgain: () => void }) {
  return (
    <Card aria-labelledby="step-title">
      <h1 id="step-title" className="text-title font-medium tracking-[-0.01em] text-fg">
        Yozuvingiz saqlanmadi
      </h1>
      <p className="mt-2 text-body text-fg">Brauzer hech qanday audio qaytarmadi. Mikrofonni tekshirib, qayta yozib oling.</p>
      <PillAction size="lg" icon="mic" onClick={onRecordAgain} className="mt-5 w-full sm:w-auto">
        Qayta yozib olish
      </PillAction>
    </Card>
  );
}

/* --------------------------------------------------------------------------------------------------------- history */

/** Earlier attempts at this task, each a link to its result page (/result/[id]). */
export function AttemptsCard({ attempts }: { attempts: AttemptSummary[] }) {
  if (attempts.length === 0) return null;
  return (
    <Card aria-labelledby="attempts-title">
      <CardHeader id="attempts-title" title="Urinishlaringiz" />
      <ul className="-my-1 divide-y divide-line">
        {attempts.map((attempt) => (
          <li key={attempt.id}>
            <Link
              href={`/result/${encodeURIComponent(attempt.id)}`}
              className={cx("flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left hover:bg-well/50", styles.FOCUS_RING)}
            >
              <span>
                <span className="block text-body font-semibold text-fg">{attempt.attemptNumber}-urinish</span>
                <span className="block text-caption text-fg-muted">{formatDateTime(attempt.createdAt)}</span>
              </span>
              {attempt.band ? (
                <span className="text-label font-semibold text-fg">
                  Ball {attempt.band.band} · {attempt.band.label}
                </span>
              ) : attempt.status === "failed" ? (
                <span className="text-label text-fg-muted">Baholanmagan</span>
              ) : (
                <ScoringLabel />
              )}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ---------------------------------------------------------------------------------------------------------- errors */

/**
 * The upload failed: the recording is still in this tab. Black "Qayta yuborib ko’rish"; quiet "Nusxasini yuklab olish" and
 * "Qayta yozib olish". (Sent again by itself when the device comes back online.)
 */
export function UploadFailedCard({
  message,
  recording,
  onRetry,
  onReRecord,
}: {
  message: string;
  recording: { url: string; mimeType: string } | null;
  onRetry: () => void;
  onReRecord: () => void;
}) {
  const extension = recording?.mimeType.includes("mp4") ? "m4a" : recording?.mimeType.includes("ogg") ? "ogg" : "webm";
  return (
    <div className="mx-auto max-w-2xl">
      <Card aria-labelledby="step-title">
        <h1 id="step-title" className="text-title font-medium tracking-[-0.01em] text-fg">
          Yozuvingiz yuborilmadi
        </h1>
        <p role="alert" className="mt-2 text-body text-fg">
          {message}
        </p>
        <p className="mt-2 text-body text-fg-muted">
          Javobingiz hali shu brauzer oynasida saqlanib turibdi. Yuborilguncha uni yopmang; internet qaytishi bilan uni o’zimiz ham yuboramiz.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <PillAction size="lg" icon="retry" onClick={onRetry} disabled={!recording} className="w-full sm:w-auto">
            Qayta yuborib ko’rish
          </PillAction>
          {recording && (
            <a href={recording.url} download={`cefro-answer.${extension}`} className={cx(styles.PILL_QUIET, "h-11 w-full sm:w-auto")}>
              Nusxasini yuklab olish
            </a>
          )}
          <PillAction size="lg" variant="quiet" icon="mic" onClick={onReRecord} className="w-full sm:w-auto">
            Qayta yozib olish
          </PillAction>
        </div>
      </Card>
    </div>
  );
}

/** A one-card message with at most one action (black when given): answer not found, can't compare, older result. */
export function NoticeCard({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: { label: string; onClick: () => void; icon?: "mic" | "retry" } | null;
}) {
  return (
    <div className="mx-auto max-w-2xl">
      <Card aria-labelledby="notice-title">
        <h1 id="notice-title" className="text-title font-medium tracking-[-0.01em] text-fg">
          {title}
        </h1>
        <div className="mt-2 text-body text-fg">{children}</div>
        {action && (
          <PillAction size="lg" icon={action.icon ?? "mic"} onClick={action.onClick} className="mt-6 w-full sm:w-auto">
            {action.label}
          </PillAction>
        )}
      </Card>
    </div>
  );
}

/** A problem above the current screen (e.g. an attempt that couldn't be opened). No button: the screen below still works. */
export function InlineNotice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-tile bg-card p-4 text-body text-fg shadow-card">
      <span className="font-semibold">{title}</span> {children}
    </p>
  );
}

/**
 * The spoken introduction of a part (Part 2, Part 3), on its own screen as in the exam: "Tinglash", the part, what
 * happens in it and the timings. Read aloud, then the chime, then the task with its one-minute countdown. The text is on
 * screen too, so a student without sound misses nothing. No button.
 */
export function PartIntroCard({
  part,
  text,
  goal,
  testId,
  note = "Bir daqiqalik tayyorlanish signaldan keyin o’zi boshlanadi.",
}: {
  part: string;
  text: string;
  goal: RetryGoal | null;
  testId?: string;
  /** What happens after the chime (Part 2: the questions are read first; Part 3: the minute starts). */
  note?: string;
}) {
  return (
    <Card aria-labelledby="step-title" data-testid={testId ?? "part-intro"} className="mx-auto w-full max-w-2xl">
      <p className="flex items-center gap-2 text-label font-semibold text-fg" aria-live="polite">
        <Icon name="play" size={16} className="text-fg-subtle" />
        Tinglash
      </p>
      <PageTitle id="step-title" className="mt-3">
        {part}
      </PageTitle>
      <p className="mt-3 text-body text-fg" data-testid="intro-text">
        {introBody(text)}
      </p>
      <p className="mt-4 text-label text-fg-muted">{note}</p>
      {goal && <GoalCard goal={goal} className="mt-4" />}
    </Card>
  );
}
