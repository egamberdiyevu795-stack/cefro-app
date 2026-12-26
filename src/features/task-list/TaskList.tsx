import Link from "next/link";
import { Card, CardHeader, Icon, PartNumber, PageTitle, cx, styles } from "@/components/ds";
import { examPartAnchor, examPartLabel, type ExamPartId } from "@/domain/speaking/exam-part";
import type { PartOffer } from "@/domain/part-offer";
import { OfferBadge } from "@/features/access/FreeOfferCard";
import { TopicFold } from "./TopicFold";

/** A row's small grey tag: one row at most, from the student's own history (never a claim about the exam). */
export type TaskTag = "Shu yerdan boshlang" | "Keyingisini sinang";

export type TaskListRow = {
  id: string;
  title: string;
  href: string;
  tag?: TaskTag;
  /** Under the title: "Practised 04.11.26" once the student has answered it; nothing before. */
  detail?: string;
  /** SAMPLE only (mock mode, `?freq=1`): a made-up "how often asked" label. */
  frequency?: string;
};

/**
 * - "open": the part is live (`PART_LIVE`): its tasks, each a link to its brief.
 * - "demo": not live, mock mode: its tasks open their mock pages, under a "Tez kunda" line.
 * - "soon": not live, real page: the card says "Tez kunda" and lists no task (its pages are a 404).
 */
export type TaskListPartStatus = "open" | "demo" | "soon";

/**
 * The part's first row: a topic picked for the student, as in the exam. Parts 1.2, 2 and 3: "Tasodifiy mavzu" (never
 * practised first, then the least recent). Part 1.1: its only row, a new question set every time.
 */
export type TaskListRandom = {
  href: string;
  title: string;
  detail: string;
  tag?: TaskTag;
};

export type TaskListPart = {
  part: ExamPartId;
  name: string;
  level: string;
  note: string;
  /** The part's timing, once, in the card header: "1 min to prepare · 2 min to speak". */
  timing: string;
  status: TaskListPartStatus;
  /** The rows carry SAMPLE frequency labels: the card says they are made up. */
  sample?: boolean;
  random?: TaskListRandom;
  /** How many of the listed topics the student has practised (shown as "2 of 7 practised"). */
  practisedCount?: number;
  tasks: TaskListRow[];
  /** What this part offers today (free, used, Telegram first, paid), shown as a label before the student taps (domain/part-offer.ts). */
  offer?: PartOffer;
};

type Timed = { preparationSeconds: number; speakingSeconds: number; delivery?: { questions: readonly { speakingSeconds: number }[] } };

const time = (s: number) => (s % 60 === 0 ? `${s / 60} daqiqa` : `${s} soniya`);

/**
 * A part's timing, said once for the whole part (every task of a part has the same timing, checked by the content
 * tests). Part 2 and 3: "1 min to prepare · 2 min to speak". Part 1 (question by question): "3 questions · 30 s each",
 * "3 questions · 45 s for the first, 30 s for the others".
 */
export function timingText(task: Timed): string {
  const questions = task.delivery?.questions;
  if (questions?.length) {
    const [first, ...rest] = questions.map((q) => q.speakingSeconds);
    const count = `${questions.length} ta savol`;
    if (rest.every((s) => s === first)) return `${count} · har biriga ${time(first)}`;
    if (rest.every((s) => s === rest[0])) return `${count} · birinchisiga ${time(first)}, qolganlariga ${time(rest[0])}`;
    return `${count} · ${questions.map((q) => time(q.speakingSeconds)).join(", ")}`;
  }
  return task.preparationSeconds > 0 ? `${time(task.preparationSeconds)} tayyorlanish · ${time(task.speakingSeconds)} gapirish` : `${time(task.speakingSeconds)} gapirish`;
}

/**
 * The task list (`/practice`, the Practice tab) on the design system: a page heading, then one card per exam part, in
 * exam order (1.1, 1.2, 2, 3; `id="part-2"`: the dashboard's part tile opens it, and its topic list with it).
 * The part's timing is said once, under its title, not on every row. "Tasodifiy mavzu" is the way in, as in the exam; the
 * topic list is folded under "Yoki mavzu tanlang", so every card is the same height whatever its list holds. Each row is
 * a link to the task's brief. The "Full
 * mock exam" card above the parts holds the page's one black button (when the mock is open or a demo; "Tez kunda" has none):
 * choosing a single task is the page itself, as on the Lessons list; the brief's "Tayyorlanishni boshlash" is the next black button.
 */
export function TaskList({
  parts,
  top,
  offerCard,
  mockCard,
  talkCard,
}: {
  parts: TaskListPart[];
  /** Above the heading: the demo label in mock mode. */
  top?: React.ReactNode;
  /** Above the mock card: "Sizga bepul", what is free today and what is not (features/access/FreeOfferCard). */
  offerCard?: React.ReactNode;
  /** Between the heading and the parts: the "To’liq mock imtihon" card, the page's one black button (features/full-mock). */
  mockCard?: React.ReactNode;
  /** Under the mock card: "Cefro bilan suhbat", for who may use it (features/voice-chat/VoiceChatCard). */
  talkCard?: React.ReactNode;
}) {
  return (
    // Desktop: two columns over the whole frame (26 Dec: one narrow column left half of the screen empty).
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 lg:mx-0 lg:max-w-none lg:grid-cols-2 lg:items-start" data-testid="task-list">
      {top && <div className="flex lg:col-span-2">{top}</div>}
      <PageTitle className="lg:col-span-2">Mashq</PageTitle>
      <div className={cx("grid gap-4 lg:col-span-2 lg:items-start", offerCard && mockCard ? "lg:grid-cols-2" : null)}>
        {offerCard}
        {mockCard}
      </div>
      {talkCard && <div className="lg:col-span-2">{talkCard}</div>}
      {parts.map(({ part, name, level, note, timing, status, sample, random, practisedCount = 0, tasks, offer }) => {
        const anchor = examPartAnchor(part);
        const locked = offer?.kind === "paid";
        return (
          <Card key={part} id={anchor} aria-labelledby={`${anchor}-heading`} className="scroll-mt-4" data-status={status}>
            {/* The part's own number leads the card on desktop (owner, 26 Dec), as on Home. */}
            <PartNumber part={part} quiet={locked} className="mb-3 hidden lg:block" />
            <CardHeader
              id={`${anchor}-heading`}
              title={
                // Desktop: the number stands above, so the title is the name alone (as on Home); screen readers hear both.
                <>
                  <span className="lg:sr-only">{examPartLabel(part)} · </span>
                  {name}
                </>
              }
              action={
                <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                  {status === "open" && <OfferBadge offer={offer} />}
                  <span className="shrink-0 rounded-full bg-well px-2.5 py-1 text-label font-medium text-fg">{level}</span>
                </span>
              }
              className="mb-3"
            />
            <p className="text-label text-fg-muted">{note}</p>
            <p className="mt-2 flex items-center gap-1.5 text-label font-medium text-fg" data-testid="part-timing">
              <Icon name="clock" size={14} className="shrink-0 text-fg-muted" />
              {timing}
            </p>
            {status !== "open" && (
              <p className="mt-3 text-label text-fg-muted" data-testid="part-status">
                <span className="font-medium text-fg">Tez kunda.</span>
                {status === "demo" ? " Pastdagi namunani sinab ko’rishingiz mumkin; u baholanmaydi." : null}
              </p>
            )}
            {sample && (tasks.length > 0 || random) && (
              <p className="mt-3 rounded-tile bg-well px-3 py-2 text-label text-fg" data-testid="sample-frequency-note">
                <span className="font-medium">Namuna belgilar.</span> G’oyani ko’rsatish uchun o’ylab topilgan, haqiqiy imtihon ma’lumoti emas. Ko’p so’raladigandan kam so’raladiganga qarab tartiblangan.
              </p>
            )}
            {random && <RandomRow random={random} locked={locked} />}
            {tasks.length > 0 && (
              <MaybeFold
                anchor={anchor}
                fold={Boolean(random)}
                count={status === "open" ? `${tasks.length} tadan ${practisedCount} tasi mashq qilindi` : undefined}
              >
                <ul className={cx("divide-y divide-line", random ? "mt-1" : "mt-2")}>
                  {tasks.map((task) => (
                    <li key={task.id}>
                      <Link href={task.href} className={cx("flex min-h-14 items-center gap-3 py-2.5 hover:text-fg", styles.FOCUS_RING)} data-testid="task-link">
                        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-well text-fg">
                          <Icon name={task.detail ? "check" : locked ? "lock" : "mic"} size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-body font-semibold text-fg">{task.title}</span>
                          {(task.frequency || task.detail) && (
                            <span className="block text-caption text-fg-muted">{[task.frequency, task.detail].filter(Boolean).join(" · ")}</span>
                          )}
                        </span>
                        {task.tag && !locked && <Tag>{task.tag}</Tag>}
                        <Icon name="chevronDown" size={16} className="-rotate-90 text-fg-subtle" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </MaybeFold>
            )}
          </Card>
        );
      })}
    </div>
  );
}

/**
 * The topic list, folded behind "Yoki mavzu tanlang" where the part has a Random topic row above it (the usual case), so
 * every part card is the same height whatever its list holds. Part 1.1, whose list IS the part (no random row), keeps
 * its rows open: there is nothing to fold them under.
 */
function MaybeFold({ anchor, fold, count, children }: { anchor: string; fold: boolean; count?: string; children: React.ReactNode }) {
  return fold ? (
    <TopicFold anchor={anchor} summary="Yoki mavzu tanlang" count={count}>
      {children}
    </TopicFold>
  ) : (
    <>{children}</>
  );
}

/** A row's small tag; on the grey random tile it sits on the card colour so it still reads as a pill. */
function Tag({ children, onWell = false }: { children: React.ReactNode; onWell?: boolean }) {
  return (
    <span className={cx("shrink-0 rounded-full px-2.5 py-1 text-label font-medium text-fg", onWell ? "bg-card" : "bg-well")} data-testid="task-tag">
      {children}
    </span>
  );
}

/**
 * The part's first row, on a grey tile so it reads as the suggested way in: a topic picked for the student, as the exam
 * does. A link, not a black button: the page keeps one black button (the mock exam card). Not prefetched, so each tap
 * is a fresh pick.
 */
function RandomRow({ random, locked = false }: { random: TaskListRandom; locked?: boolean }) {
  return (
    <Link
      href={random.href}
      prefetch={false}
      className={cx("mt-4 flex min-h-16 items-center gap-3 rounded-tile bg-well px-3 py-3 hover:bg-line", styles.FOCUS_RING)}
      data-testid="random-link"
    >
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-fg">
        <Icon name={locked ? "lock" : "shuffle"} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-fg">{random.title}</span>
        <span className="block text-caption text-fg-muted">{random.detail}</span>
        {random.tag && !locked && (
          <span className="mt-2 flex">
            <Tag onWell>{random.tag}</Tag>
          </span>
        )}
      </span>
      <Icon name="chevronDown" size={16} className="-rotate-90 text-fg-subtle" />
    </Link>
  );
}
