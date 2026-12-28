import type { Metadata } from "next";
import { accessLimitsOn, accessSummary, readAccessSettings } from "@/server/access/access-store";
import { SUPPORT_HREF } from "@/domain/access";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DemoLabel } from "@/components/ds";
import { FEATURE_FLAGS, PART_LIVE, allFlags, fullMockLive, type FeatureFlags } from "@/config/features";
import { listAllSpeakingTasks } from "@/content/speaking";
import { listArgumentTasks } from "@/content/speaking/part3";
import { EXAM_PART_IDS, examPartListHref, examPartOf, type ExamPartId } from "@/domain/speaking/exam-part";
import type { HistoryAttempt } from "@/domain/speaking/history";
import { PART_NAMES } from "@/features/dashboard/progress";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";
import { MockExamCard, type MockCardState } from "@/features/full-mock/screens";
import { formatDate } from "@/features/history/view-model";
import { part3PracticeHref, part3RealPracticeHref } from "@/features/part3/links";
import { AppShell } from "@/features/shell/AppShell";
import { practiceHref } from "@/features/speaking-practice/lib/practice-flow";
import { byFrequency, sampleFrequency, showSampleFrequency } from "@/features/task-list/sample-frequency";
import { isTopicPart, randomTopicHref } from "@/features/task-list/random-task";
import { timingText, type TaskListPart, type TaskListRandom, type TaskListRow } from "@/features/task-list/TaskList";
import { listAttemptHistory } from "@/server/attempts/attempt-service";
import { assertServerConfigured } from "@/server/config/boot-check";
import { demoAttempts } from "@/server/demo/demo-data";
import { findCurrentUserId } from "@/server/identity/current-user";
import { findInProgressMock } from "@/server/sessions/mock-service";
import { isOnlyFreeMock } from "@/domain/access";
import { partOffers } from "@/domain/part-offer";
import { PartScreen } from "@/features/task-list/PartScreen";
import { PracticeParts } from "@/features/task-list/PracticeParts";
import { VoiceChatFab } from "@/features/voice-chat/VoiceChatFab";
import { canTalkToCefro } from "@/server/voice-chat/access";

export const metadata: Metadata = { title: "Mashq" };

/** One line under each part's title: what the part asks, from the exam format (docs/part1-plan.md, Speaking_format). */
const PART_NOTES: Record<ExamPartId, string> = {
  "1.1": "Uchta qisqa shaxsiy savol, birma-bir.",
  "1.2": "Ikki rasm haqida uchta savol.",
  "2": "Uchta savol va bitta rasm. Savollarga javob bering: rasmni tasvirlash hech biriga javob bo’lmaydi.",
  "3": "Bitta fikr, Pros va Cons ro’yxati bilan. Ikkala tomonni ham asoslang.",
};

/** Each part's lessons. */
const PART_LESSONS: Record<ExamPartId, string> = { "1.1": "/learn?part=1.1", "1.2": "/learn?part=1.2", "2": "/learn", "3": "/learn/part-3" };

/** Each part's target level (docs/part1-plan.md: 1.1 targets A2, 1.2 B1). */
const PART_LEVELS: Record<ExamPartId, string> = { "1.1": "A2", "1.2": "B1", "2": "B2", "3": "C1" };

/*
 * Mashq (`/practice`; owner, 27 Dec: one question, four answers): "Qaysi qismda gapirasiz?" with the four parts in exam order, each saying
 * whether it is free today, then the full mock with the page's one black button. `?part=1.2|2|3`: that part's own screen
 * (features/task-list/PartScreen): what it asks, its timing, a random topic, and its topics. Part 1.1 is random by itself, so its row opens
 * its questions at once. Home's part tiles open the same screens.
 *
 * A part that is not live says "Tez kunda": on the real page with no link (its pages are a 404); in mock mode it opens its demo.
 * No order claims how often a task comes up in the exam: we have no such data.
 *
 * `?mock=1&freq=1`: SAMPLE "Often / Sometimes / Rarely asked" labels, tasks sorted often → rarely, each card saying
 * they are made up (features/task-list/sample-frequency.ts). For the owner to judge the idea; never on the real site.
 *
 * Real page: the full server configuration is checked on every request (it used to come from the `(site)` layout).
 * `?mock=1` (mock mode): no check, the demo student's attempts (no cookie or database read), the demo label, and every
 * link keeps ?mock=1. `?flags=off` previews the frame with every flag off.
 */
export default async function PracticePage(props: PageProps<"/practice">) {
  const query = await props.searchParams;
  const mock = isMockQuery(query);
  await connection();
  if (!mock) assertServerConfigured();
  const flags: FeatureFlags = query.flags === "off" ? allFlags(false) : FEATURE_FLAGS;
  // SAMPLE frequency labels (made up, for the owner to judge the idea): mock mode with ?freq=1 only.
  const sample = showSampleFrequency(mock, query.freq);

  const userId = mock ? null : await findCurrentUserId();
  const attempts: HistoryAttempt[] = mock ? await demoAttempts(new Date()) : userId ? await listAttemptHistory(userId) : [];

  const speaking = listAllSpeakingTasks();
  const liveTasks = speaking.filter((t) => {
    const part = examPartOf(t);
    return part !== null && PART_LIVE[part];
  });
  const liveIds = new Set(liveTasks.map((t) => t.id));
  const practised = attempts.filter((a) => liveIds.has(a.taskId));
  const lastPractised = (taskId: string) => practised.find((a) => a.taskId === taskId)?.createdAt ?? null;
  const lastPractisedAny = (taskId: string) => attempts.find((a) => a.taskId === taskId)?.createdAt ?? null;
  // Every topic the student has answered (Part 3 included), for "2 of 7 practised".
  const practisedIds = new Set(attempts.map((a) => a.taskId));
  // Part 1.1's attempts carry their set's id; its one row says when the last set was answered.
  const lastPart11 = attempts.find((a) => a.part === "1.1")?.createdAt ?? null;

  /**
   * The part's first row (features/task-list/random-task.ts). Part 1.1: its one entry, a new question set each time,
   * keeping its "Shu yerdan boshlang" / "Keyingisini sinang" tag. Parts 1.2, 2 and 3: "Tasodifiy mavzu".
   */
  const randomRow = (part: ExamPartId, rows: TaskListRow[], { live, mock }: { live: boolean; mock: boolean }): TaskListRandom | undefined => {
    if (part === "1.1") {
      const entry = rows[0];
      if (!entry) return undefined;
      const last = live ? lastPart11 : null;
      return {
        href: entry.href,
        title: "Tasodifiy savollar",
        detail: last ? `Har safar yangi savollar · Mashq qilingan: ${formatDate(last)}` : "Har safar yangi savollar, imtihondagidek",
      };
    }
    if (!isTopicPart(part) || rows.length < 2) return undefined;
    return { href: randomTopicHref(part, { mock }), title: "Tasodifiy mavzu", detail: "Siz uchun tanlandi, imtihondagidek. Avval yangi mavzular." };
  };

  // What each part offers today, said before the student taps one (domain/part-offer.ts; owner, 12 Dec). Read first: every card shows it.
  const summary = !mock && accessLimitsOn() && userId ? await accessSummary(userId) : null;
  // A visitor: what a new account gets. A part with no free check says "Pullik" here too, not only once a topic is open (27 Dec).
  const visitorPaid = !mock && accessLimitsOn() && !summary?.registered ? (await readAccessSettings()).freePracticeByPart : null;
  const offers = summary && summary.registered ? partOffers(summary) : null;

  const parts: TaskListPart[] = EXAM_PART_IDS.map((part) => {
    const live = PART_LIVE[part];
    const status = live ? "open" : mock ? "demo" : "soon";
    const timed = part === "3" ? listArgumentTasks() : speaking.filter((t) => examPartOf(t) === part);
    const rows: TaskListRow[] =
      status === "soon"
        ? []
        : part === "3"
          ? listArgumentTasks().map((t) => {
              const last = live ? lastPractisedAny(t.id) : null;
              return {
                id: t.id,
                title: t.title,
                href: live && !mock ? part3RealPracticeHref(t.id) : part3PracticeHref(t.id),
                detail: last ? `Mashq qilingan: ${formatDate(last)}` : undefined,
              };
            })
          : speaking
              .filter((t) => examPartOf(t) === part)
              .map((t) => {
                const last = live ? lastPractised(t.id) : null;
                return {
                  id: t.id,
                  title: t.title,
                  href: practiceHref(t.id, { mock }),
                  detail: last ? `Mashq qilingan: ${formatDate(last)}` : undefined,
                };
              });
    const shown = sample ? byFrequency(rows).map((r) => ({ ...r, frequency: sampleFrequency(r.id) })) : rows;
    const random = status === "soon" ? undefined : randomRow(part, shown, { live, mock });
    return {
      part,
      name: PART_NAMES[part],
      level: PART_LEVELS[part],
      note: PART_NOTES[part],
      timing: timed[0] ? timingText(timed[0]) : "",
      status,
      sample,
      random,
      // Part 1.1 has no list: its one row is the random one.
      tasks: part === "1.1" ? [] : shown,
      practisedCount: live ? shown.filter((r) => practisedIds.has(r.id)).length : 0,
      offer: offers?.[part] ?? (visitorPaid && visitorPaid[part] <= 0 ? { kind: "paid" } : undefined),
    };
  });
  const live = fullMockLive();
  const talk = !mock && (await canTalkToCefro(userId));
  const inProgress = !mock && live && userId ? await findInProgressMock(userId) : null;
  // Access (domain/access.ts): how many mocks are left, or the lock (only while the limits are on).
  const access = !mock && live && !inProgress && accessLimitsOn() ? summary : undefined;
  let mockLock: "no_mocks" | "mock_needs_account" | null = null;
  if (access === null) mockLock = "mock_needs_account";
  else if (access && access.mocksLeft !== "unlimited") mockLock = !access.registered ? "mock_needs_account" : access.mocksLeft === 0 ? "no_mocks" : null;
  const practiceLeft = summary && summary.practiceLeft !== "unlimited" ? summary.practiceLeft : null;
  // The free numbers are per part (domain/access.ts); an account's own number is one total for any part.
  const leftByPart =
    summary && practiceLeft !== null && summary.access.practicePerDay === null
      ? EXAM_PART_IDS.map((part) => `Part ${part}: ${summary.practiceLeftByPart[part]} ta`).join(" · ")
      : null;
  const mockState: MockCardState = mock
    ? { kind: "demo", href: mockLink("/practice/mock", true), soon: !live }
    : !live
      ? { kind: "soon" }
      : inProgress
        ? { kind: "continue", href: "/practice/mock", done: inProgress.parts.filter((p) => p.attemptId).map((p) => p.part) }
        : mockLock
          ? { kind: "locked", lock: mockLock }
          : { kind: "start", href: "/practice/mock", left: access ? access.mocksLeft : undefined, ...(access && isOnlyFreeMock(access.mocksLeft, access.access) ? { free: true as const } : {}) };

  // One part (`?part=2`): a random topic, or one from its list. Part 1.1 is random by itself, so it opens its questions at once.
  const wanted = parts.find((p) => p.part === query.part && p.status !== "soon");
  if (wanted) {
    if (wanted.tasks.length === 0) redirect(wanted.random?.href ?? mockLink("/practice", mock));
    return (
      <AppShell flags={flags} account={mock ? "mock" : "real"} back={{ href: mockLink("/practice", mock), label: "Mashq" }} activeHref="/practice">
        <PartScreen p={wanted} top={mock ? <DemoLabel variant="mode" className="justify-self-start bg-card" /> : undefined} pricingHref={mockLink("/pricing?sabab=balans", mock)} lessonsHref={mockLink(PART_LESSONS[wanted.part], mock)} mockHref={mockLink("/practice/mock", mock)} mocksLeft={live && summary ? summary.mocksLeft : 0} />
      </AppShell>
    );
  }

  return (
    <AppShell flags={flags} account={mock ? "mock" : "real"} back={false} activeHref="/practice">
      <PracticeParts
        parts={parts}
        partHref={(part) => (part === "1.1" ? (parts[0].random?.href ?? mockLink(examPartListHref(part), mock)) : mockLink(examPartListHref(part), mock))}
        mockFirst={mockState.kind === "continue"}
        top={
          mock ? (
            <DemoLabel variant="mode" className="justify-self-start bg-card" />
          ) : offers ? undefined : practiceLeft !== null ? (
            <p className="text-label text-fg-muted" data-testid="practice-left">
              Bugun qolgan bepul mashq javoblari: <span className="font-medium text-fg">{leftByPart ?? `${practiceLeft} ta`}</span>
              {practiceLeft === 0 && (
                <>
                  {" · "}
                  <a href={SUPPORT_HREF} className="font-medium text-fg underline underline-offset-2">
                    ko’proq so’rash
                  </a>
                </>
              )}
            </p>
          ) : undefined
        }
        mockCard={<MockExamCard state={mockState} />}
      />
      {(talk || (mock && query.suhbat === "1")) && <VoiceChatFab />}
    </AppShell>
  );
}
