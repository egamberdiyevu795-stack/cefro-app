import { ExamParts, type ExamPartTileView } from "@/features/dashboard/ExamParts";
import { HomeMockCard } from "@/features/dashboard/HomeMockCard";
import { isOnlyFreeMock } from "@/domain/access";
import { partOffers } from "@/domain/part-offer";
import type { Metadata } from "next";
import { connection } from "next/server";
import { DemoLabel, Sidebar, TopBar, TopBarLink, cx } from "@/components/ds";
import { FEATURE_FLAGS, allFlags, fullMockLive, type FeatureFlags } from "@/config/features";
import { getSpeakingTask, listSpeakingTasks } from "@/content/speaking";
import { getArgumentTask } from "@/content/speaking/part3";
import { addDays, examDateState, MAX_DAYS_AHEAD, todayIn } from "@/domain/exam-date";
import type { HistoryAttempt, HistoryMock } from "@/domain/speaking/history";
import { AccountTab } from "@/features/dashboard/AccountTab";
import { ExamDate } from "@/features/dashboard/ExamDate";
import { ExamDatePrompt } from "@/features/dashboard/ExamDatePrompt";
import { NextStepCard } from "@/features/dashboard/NextStepCard";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { SPEAKING_INTRO_STEP } from "@/content/lesson-flow/speaking-intro";
import { TrialPill } from "@/features/dashboard/TrialPill";
import { lessonAccessFor } from "@/server/access/plan";
import { VoiceChatFab } from "@/features/voice-chat/VoiceChatFab";
import { canTalkToCefro } from "@/server/voice-chat/access";
import { PLAN } from "@/config/pricing";
import { PRICING_COPY } from "@/content/copy/uz";
import { formatSom, tashkentDay } from "@/domain/pricing/offer";
import { ContinueMockCard } from "@/features/full-mock/screens";
import { LessonsCard } from "@/features/lesson-flow/LessonsCard";
import { TodayCard } from "@/features/lesson-flow/TodayCard";
import { demoDayPlanProgress } from "@/features/lesson-flow/day-plan";
import { homeLesson } from "@/features/lesson-flow/home-lesson";
import { FeedbackCard } from "@/features/growth/FeedbackCard";
import { GrowthLinks } from "@/features/growth/GrowthLinks";
import { InviteCard } from "@/features/growth/InviteCard";
import { readInviteCard } from "@/server/growth/invites";
import { hasGivenFeedback } from "@/server/growth/feedback";
import { PART2_MAP } from "@/content/lesson-flow/map";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";
import { demoAttempts, demoExamDate, demoHref, demoTranscript } from "@/server/demo/demo-data";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";
import { navItemsFor } from "@/features/dashboard/mock-data";
import {
  dashboardFix,
  dashboardView,
  partTiles,
  practiseNext,
  progress,
  progressPreview,
  scoredAttempts,
  type TaskInfo,
} from "@/features/dashboard/progress";
import {
  BiggestFixCard,
  FindYourLevelCard,
  GuestCard,
  ProgressCard,
  BiggestFixPreviewCard,
  ProgressPreviewCard,
  RECENT_ATTEMPT_COUNT,
  RecentAttemptsCard,
  Wordmark,
} from "@/features/dashboard/sections";
import { recentRows } from "@/features/history/view-model";
import { getAttemptViewForUser, listAttemptHistory } from "@/server/attempts/attempt-service";
import { DEMO_MOCK_HREF, demoMockHistory } from "@/server/demo/demo-mock";
import { listMockHistory } from "@/server/sessions/mock-history";
import { levelTarget } from "@/server/dashboard/target";
import { readExamDate } from "@/server/exam-date/exam-date-store";
import { findInProgressMock } from "@/server/sessions/mock-service";
import { findCurrentUserId, isSignedIn } from "@/server/identity/current-user";
import { asDemoTeacher, isDemoTeacherQuery, teacherLinks } from "@/features/teacher/links";
import { YourClassesCard } from "@/features/teacher/sections";
import { classSummary, type ClassSummary } from "@/features/teacher/view-model";
import { DEMO_CLASS, demoClassStudents } from "@/server/demo/demo-teacher";
import { accessLimitsOn, accessSummary, dayPlanInMock, dayPlanOn } from "@/server/access/access-store";
import { teacherLive } from "@/server/teacher/release";
import { classWithStudents } from "@/server/teacher/teacher-service";
import { listOwnClasses, userRole } from "@/server/teacher/teacher-store";

export const metadata: Metadata = { title: "Bosh sahifa" };

/** One desktop column of Home; on phones its cards join the single list. */
const COLUMN = "contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4";
/** Home's first row on desktop: the lesson, the full mock and the exam date as equal cards, as tall as the tallest (two when one is missing). */
const TOP_ROW = "contents lg:col-span-2 lg:grid lg:auto-cols-fr lg:grid-flow-col lg:gap-4";

/*
 * The student's dashboard, from their own attempts (`listAttemptHistory`, the same owner rule as History and the
 * result page) and their exam date. Every number is computed by the pure functions in features/dashboard/progress.ts.
 *
 * Returning (at least one scored answer), desktop:
 *   row 1: [ Practise next             ] [ Exam date*      ]
 *   row 2: [ Speaking progress + radar ] [ Exam parts      ]
 *   row 3: [ Recent attempts           ] [ Biggest fix     ]
 * Returning, phone: practise next, exam date*, progress, biggest fix, radar, recent attempts, exam parts.
 * First visit (no attempts), and attempts none scored yet: the returning layout's cards in the same places, each showing
 *   what will appear in it: [ Find your level | When is your exam?* ], [ Speaking progress, empty | Exam parts ],
 *   [ Recent attempts (empty, or the unscored ones) | Biggest fix, empty ]. Nothing moves when the first result
 *   arrives. No black button but "Birinchi mashqingizni boshlang" / "Mashqni boshlash", no number that reads as a result.
 * The Account tab (a link to the Account page) is always in the nav, whatever the flags.
 * Signed out (no account, not mock mode): a quiet "Siz tizimga kirmagansiz" card (GuestCard), whatever the view: first on
 *   phones, under the cards on desktop (the cards have fixed rows).
 *
 * * flag `examCountdown`; with it off, Practise next takes the full row. After Skip (or Remove date) the slot shows a
 *   small "Imtihon sanasini qo’shish".
 * Exam part tiles: all four, always. A live part (`PART_LIVE`) says Start / Practise; the others "Tez kunda" (text,
 *   no link: the only "Tez kunda" on any page). No control on this page does nothing (no search, bell, Mock exam,
 *   period filter or attempt row menu: removed before launch).
 * `?flags=off` previews the page with every flag off.
 * A full mock in progress (docs/v1-plan.md, step 2; only while the real mock is open) puts "Mockingizni davom ettiring" on top of
 * Home: its "Davom etish" is then the page's one black button, and Practise next / Start practice are grey.
 *
 * `?mock=1` (mock mode): the demo student (server/demo/demo-data.ts) instead of the caller's own data, through the
 * same code. No database, no cookie read, no API call (the exam date changes only on the page); works with no
 * configuration at all (a Vercel Preview with no variables). Every link keeps ?mock=1, and the demo label is shown.
 *
 * Teacher view (docs/teacher-plan.md, T1): a teacher's Home starts with "Sinflaringiz", whose "Sinf ochish" is the
 * page's one black button (Practise next / Start practice are grey for a teacher). A teacher never sees the student
 * "Darajangizni aniqlang" onboarding card (their Home is about their classes; the Exam parts tiles stay, so they can still
 * open a task). Real teachers only once the Teacher
 * view is on (parent consent); `?mock=1&as=teacher` is the demo teacher (Demo class, six made-up students, no
 * practice of their own).
 */
export default async function DashboardPage(props: PageProps<"/dashboard">) {
  const query = await props.searchParams;
  const flags: FeatureFlags = query.flags === "off" ? allFlags(false) : FEATURE_FLAGS;
  await connection();
  const now = new Date();

  const mock = isMockQuery(query);
  const demoTeacher = mock && isDemoTeacherQuery(query);
  // Mock mode reads nothing: no cookie, no database.
  const userId = mock ? null : await findCurrentUserId();
  // Signed out (an anonymous browser, or nobody yet): the guest card on top. Mock mode is the demo account.
  // The reads below do not depend on each other, only on who is asking: start them together, not one after another
  // (each is a round trip to the database, and they used to add up before the page could show anything).
  const [signedIn, role, inProgress, realAttempts, realExamDate, realMocks, lessonProgress, part2FeedbackGiven, access, lessonAccess, talk, dayPlan] = await Promise.all([
    mock ? true : isSignedIn(),
    userId && teacherLive() ? userRole(userId) : null,
    userId && fullMockLive() ? findInProgressMock(userId) : null,
    userId ? listAttemptHistory(userId) : null,
    userId ? readExamDate(userId) : null,
    userId ? listMockHistory(userId) : null,
    userId ? readLessonProgress(userId) : undefined,
    userId ? hasGivenFeedback(userId, "part2_lessons") : true,
    userId && accessLimitsOn() && fullMockLive() ? accessSummary(userId) : null,
    // The free days left, for the Home trial pill (owner, 14 Dec).
    userId && !mock ? lessonAccessFor(userId, now) : null,
    // Cefro bilan suhbat: only who may use it sees the card (server/voice-chat/access.ts).
    !mock && canTalkToCefro(userId),
    // The daily plan (Admin → New users, 27 Dec). Mock mode: `?reja=1` / `?reja=0` (dayPlanInMock).
    mock ? dayPlanInMock(query.reja) : dayPlanOn(),
  ]);
  // The one free full mock is this student's free scoring (no free practice answer left): the first button opens it.
  const freeMock = access !== null && access.practiceLeft === 0 && access.mocksLeft !== 0;
  // Nothing scorable is free (owner, 10 Dec: no free mock either): the first button opens the first free lesson.
  const lessonsFirst = access !== null && access.practiceLeft === 0 && access.mocksLeft === 0;
  const guest = !signedIn;
  const isTeacher = demoTeacher || role === "teacher";
  const classes: ClassSummary[] | null = !isTeacher
    ? null
    : demoTeacher
      ? [classSummary(DEMO_CLASS, await demoClassStudents(now))]
      : await Promise.all((await listOwnClasses(userId!)).map(async (c) => classSummary(c, (await classWithStudents(userId!, c.id)).students)));
  const mockInProgress = inProgress ?? null;
  const quietNext = isTeacher || mockInProgress !== null;
  const teacherHref = (path: string) => (demoTeacher ? asDemoTeacher(path) : path);
  const attempts: HistoryAttempt[] = demoTeacher ? [] : mock ? await demoAttempts(now) : (realAttempts ?? []);
  const stored = demoTeacher ? { examDate: null, examDateSkippedAt: null } : mock ? demoExamDate(now) : (realExamDate ?? { examDate: null, examDateSkippedAt: null });
  // Links built from the attempts: in mock mode they open the demo's own pages, with ?mock=1.
  const link = mock ? demoHref : (href: string) => href;

  const tasks: TaskInfo[] = listSpeakingTasks().map(({ id, title, part, level, preparationSeconds, speakingSeconds }) => ({
    id, title, part, level, preparationSeconds, speakingSeconds,
  }));
  const target = levelTarget();
  const summary = progress(attempts, { target, now });
  const latestScored = scoredAttempts(attempts)[0];
  // The second round of reads (each needs the first round's answers) also runs together, not one after another.
  const wantsInvite = !mock && signedIn && !isTeacher && userId;
  const [transcript, invite] = await Promise.all([
    !latestScored
      ? ""
      : mock
        ? demoTranscript(latestScored.id)
        : userId
          ? getAttemptViewForUser(userId, latestScored.id).then((v) => v.transcript?.text ?? "")
          : "",
    wantsInvite ? readInviteCard(userId) : null,
  ]);
  const builtFix = dashboardFix(attempts, {
    prompts: (id) => getSpeakingTask(id)?.prompts ?? [],
    transcript,
    target,
    argumentPoints: (id) => getArgumentTask(id)?.points,
  });
  const fix = builtFix && { ...builtFix, retryHref: link(builtFix.retryHref) };
  const builtNext = practiseNext(attempts, tasks);
  const next = builtNext && { ...builtNext, href: link(builtNext.href) };
  // Each tile says what the part offers today, so a student knows which part is free before tapping (owner, 12 Dec).
  const offers = !isTeacher && access && access.registered ? partOffers(access) : null;
  const tiles: ExamPartTileView[] = partTiles(attempts).map((t) => ({ ...t, part: t.partLabel, href: t.href && link(t.href), offer: offers?.[t.part] }))
  const view = dashboardView(attempts);
  // Recent attempts: a mock is one row opening the mock result, like History (its parts still count in the numbers above).
  const demoMock = mock && !demoTeacher ? await demoMockHistory(now) : null;
  const mocks: HistoryMock[] = demoTeacher ? [] : demoMock ? demoMock.mocks : (realMocks ?? []);
  // No mock yet: no "Part 2 dan boshlang" on the Part 2 tile (the lessons card says where to start).
  const startHere = !mock && mocks.length === 0;
  // Home's lesson (spec 11 Dec): Speakingga tanishtiruv for a new student, a lesson left halfway, or the chosen part's next one.
  const lesson = homeLesson({
    done: lessonProgress?.done ?? {},
    resumeAt: Object.fromEntries(Object.entries(lessonProgress?.resume ?? {}).map(([step, r]) => [step, r.at])),
    start: lessonProgress?.start?.part,
  });
  // Owner, 14 Dec: right after the first lesson, Home's first card is the part the student said is hardest, with one black
  // button to its next lesson, until they finish a lesson of that part. Mock mode shows it with `?boshlash=<part>`.
  const demoStart = mock && typeof query.boshlash === "string" && ["1.1", "1.2", "2", "3"].includes(query.boshlash) ? (query.boshlash as ExamPartId) : null;
  const nextStep = demoStart
    ? homeLesson({ done: { [SPEAKING_INTRO_STEP]: now.getTime() }, resumeAt: {}, start: demoStart })
    : !isTeacher && lessonProgress?.start && lesson.kind === "next" && lesson.doneInPart === 0
      ? lesson
      : null;
  // The next-step card holds the page's one black button while it shows.
  // 23 Dec: for a returning student the next lesson is Home's main action, so its card holds the black button and "Keyingi
  // mashq" goes grey. Once every lesson of the part is finished, practice leads again.
  // 24 Dec: a new student's Home is one thing to do. Their next lesson is the main card, the date and the empty progress card
  // follow; "Darajangizni aniqlang", the part tiles and the empty lists wait for a first answer. A free mock still leads.
  const newcomer = view === "first_visit" && !freeMock && !quietNext && !isTeacher && nextStep === null && lesson.kind !== "all-done";
  const lessonMain = newcomer || view === "returning" && !quietNext && !isTeacher && nextStep === null && lesson.kind !== "all-done";
  const quietFirst = quietNext || nextStep !== null || lessonMain;
  const recent = recentRows(demoMock ? [...attempts, ...demoMock.attempts] : attempts, mocks, RECENT_ATTEMPT_COUNT).map((row) => ({
    ...row,
    href: row.mock ? (mock ? DEMO_MOCK_HREF : row.href) : link(row.href),
  }));

  const today = todayIn(now);
  const exam = examDateState(stored, now);
  const examSlot = (variant: "card" | "inline", className?: string) =>
    flags.examCountdown ? (
      <ExamDate state={exam} today={today} max={addDays(today, MAX_DAYS_AHEAD)} variant={variant} demo={mock} className={className} />
    ) : null;
  const countdown = flags.examCountdown;
  // Growth: the Part 2 feedback question appears once, after the last Part 2 lesson is finished, until it is answered.
  const part2Finished = Boolean(lessonProgress?.done[PART2_MAP[PART2_MAP.length - 1].step]);
  const lessonsDone = Object.values(lessonProgress?.done ?? {}).filter(Boolean).length;
  const askPart2Feedback = !mock && signedIn && !isTeacher && part2Finished && !part2FeedbackGiven;

  // The returning student's Home stands in two columns on desktop; every other Home is one short list.
  const columns = view === "returning" && Boolean(summary && fix && next);
  // The first row: lesson | full mock | exam date (26 Dec), the same for a returning and a brand-new student.
  const afterIntro = nextStep !== null && view === "first_visit"; // nothing answered yet: like a brand-new student, no empty reports
  const topRow = columns || newcomer || nextStep !== null;
  const place = columns ? "lg:order-none" : "lg:col-span-2";
  // The daily plan (27 Dec): Home's main lesson card is the "Bugun" card (it shows the lessons card itself until the
  // introduction is done).
  const todayCard = dayPlan && lessonMain;
  const lessonsCard =
    !isTeacher &&
    (todayCard ? (
      <TodayCard owner={mock ? "demo" : (userId ?? "anon")} demo={mock} server={mock && query.reja === "1" ? demoDayPlanProgress(now.getTime()) : (lessonProgress ?? undefined)} className={cx("order-first", topRow ? "lg:order-none" : place)} />
    ) : (
      <LessonsCard owner={mock ? "demo" : (userId ?? "anon")} demo={mock} server={lessonProgress ?? undefined} main={lessonMain} className={cx("order-first", topRow ? "lg:order-none" : place)} />
    ));
  // The full mock (owner, 26 Dec). Black only when no lesson is left to lead with.
  const homeMock = !isTeacher && mockInProgress === null && (mock || fullMockLive()) && (
    <HomeMockCard left={access ? access.mocksLeft : null} free={access !== null && isOnlyFreeMock(access.mocksLeft, access.access)} primary={!lessonMain && !quietFirst} mock={mock} className={newcomer || nextStep ? "order-3 lg:order-none" : "order-1 lg:order-none"} />
  );
  const inviteCard = invite && !newcomer && <InviteCard invite={invite} where="dashboard" className={cx(lessonsDone > 0 ? "order-2" : "order-last", columns ? "lg:order-none" : "lg:order-last lg:col-span-2")} />;

  return (
    <div className="min-h-dvh bg-page font-ui text-fg md:p-6">
      <div className="mx-auto flex max-w-[1280px] px-4 pt-4 md:min-h-[calc(100dvh-3rem)] md:gap-6 md:rounded-shell md:bg-shell md:p-6 md:shadow-card">
        <aside className="md:flex md:w-12 md:shrink-0 md:flex-col md:items-center md:gap-8">
          <Wordmark variant="mark" className="hidden md:flex" mock={mock} href={demoTeacher ? asDemoTeacher("/dashboard") : undefined} />
          <Sidebar
            items={navItemsFor(flags, mock).map((item) => (demoTeacher && item.href.startsWith("/dashboard") ? { ...item, href: asDemoTeacher("/dashboard") } : item))}
            activeHref="/dashboard"
            last={<AccountTab source={mock ? "mock" : "real"} href={demoTeacher ? asDemoTeacher("/profile") : undefined} />}
          />
        </aside>

        <div className="min-w-0 flex-1">
          <header className="mb-4 flex flex-col gap-2 md:mb-5">
            <div className="flex h-11 items-center md:hidden">
              <Wordmark mock={mock} href={demoTeacher ? asDemoTeacher("/dashboard") : undefined} />
            </div>
            <div className="hidden sm:block">
              <TopBar
                actions={
                  <TopBarLink href={mockLink("/practice", mock)} icon="layers">
                    Barcha topshiriqlar
                  </TopBarLink>
                }
              />
            </div>
            {mock && <DemoLabel variant={demoTeacher ? "class" : "data"} className="self-start bg-card" />}
            {/* The free days, visible on Home (owner, 14 Dec); a tap explains what is free, until when, and what comes after. */}
            {signedIn && !isTeacher && lessonAccess?.kind === "trial" && (
              <TrialPill
                daysLeft={lessonAccess.daysLeft}
                totalDays={lessonAccess.totalDays}
                until={PRICING_COPY.dayMonth(tashkentDay(new Date(lessonAccess.endsAt.getTime() - 1)))}
                price={PRICING_COPY.somAmount(formatSom(PLAN.price))}
                planDays={PLAN.days}
                mocks={PLAN.mocks}
                lessonsHref="/lessons"
                pricingHref="/pricing?manba=sinov-home"
              />
            )}
          </header>

          <main id="main" className="grid grid-cols-1 gap-4 pb-28 md:pb-0 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,0.46fr)] lg:items-start">
            {guest && <GuestCard className={newcomer ? "order-3 lg:order-none lg:col-span-2" : "order-first lg:col-span-2"} />}
            {/* Owner, 13 Dec: a student with no speaking date is asked for it as Home opens. A brand-new student is asked at
                the end of the intro instead, so this waits until they have done something (the intro, a lesson or a mock). */}
            {/* 14 Dec: not while the next-step card shows; its countdown card right below asks for the date in place. */}
            {flags.examCountdown && !mock && signedIn && !isTeacher && !nextStep && (lessonProgress?.start || lessonsDone > 0 || (realAttempts?.length ?? 0) > 0) && (
              <ExamDatePrompt state={exam} range={lessonProgress?.start?.exam} today={today} max={addDays(today, MAX_DAYS_AHEAD)} nowMs={now.getTime()} />
            )}
            {classes && (
              <YourClassesCard
                classes={classes}
                newClassHref={teacherHref(teacherLinks.newClass)}
                classHref={(id) => teacherHref(teacherLinks.cls(id))}
                className="order-first lg:col-span-2"
              />
            )}
            {mockInProgress && (
              <ContinueMockCard
                href="/practice/mock"
                done={mockInProgress.parts.filter((p) => p.attemptId).map((p) => p.part)}
                quiet={isTeacher}
                className="order-first lg:col-span-2"
              />
            )}
            {/* v2 lessons: the way into "Darslar" (first on phones; under the cards on desktop, like the guest card). */}
            {topRow ? (
              <div className={TOP_ROW}>
                {/* Right after the first lesson its place is the next lesson of the part the student finds hardest (14 Dec). */}
                {nextStep?.kind === "next" ? (
                  <NextStepCard part={nextStep.part} partLabel={nextStep.partLabel} lessonName={nextStep.name} href={mockLink(nextStep.href, mock)} className="order-first lg:order-none" />
                ) : (
                  lessonsCard
                )}
                {homeMock}
                {countdown && examSlot("card", nextStep ? "order-first lg:order-none" : "order-2 lg:order-none")}
              </div>
            ) : (
              lessonsCard
            )}
            {view === "returning" && summary && fix && next ? (
              // Two columns that each keep their own height (26 Dec, owner: "ekran juda odd, space ko'p"): cards used to stand in
              // shared rows, so a short card was stretched to its tall neighbour and showed as an empty white field. On phones the
              // columns dissolve (`contents`) and the `order` numbers put every card in one list, as before.
              <>
                <ExamParts parts={tiles} className="order-3 lg:order-none lg:col-span-2" />
                <div className={COLUMN}>
                  <ProgressCard progress={summary} progressClassName="order-4 lg:order-none" radarClassName="order-6 lg:order-none" />
                  <RecentAttemptsCard flags={flags} rows={recent} mock={mock} className="order-7 lg:order-none" />
                </div>
                <div className={COLUMN}>
                  <BiggestFixCard fix={fix} className="order-5 lg:order-none" />
                  {inviteCard}
                </div>
              </>
            ) : newcomer || afterIntro ? null /* 26 Dec: no empty report (dashes, zeros and bars about nothing): it comes with the first result. */ : !isTeacher ? (
              // No scored answer yet: the same cards in the same places as a returning student's Home, each showing what
              // will appear in it, so nothing moves when the first result arrives (phones: the same order too).
              <>
                <FindYourLevelCard
                  exam={countdown ? null : examSlot("inline")}
                  hasAttempts={view !== "first_visit"}
                  freeMock={freeMock}
                  lessonsFirst={lessonsFirst}
                  lesson={lesson}
                  mock={mock}
                  quiet={quietFirst}
                  className={cx("order-1 lg:order-none lg:col-start-1 lg:row-start-1", !countdown && "lg:col-span-2")}
                />
                {countdown && !nextStep && examSlot("card", "order-2 lg:order-none lg:col-start-2 lg:row-start-1")}
                <ProgressPreviewCard preview={progressPreview(attempts, { target, now })} className="order-3 lg:order-none lg:col-start-1 lg:row-start-2" />
                <ExamParts
                  // Before the first mock the Lessons card already says where to start (Part 1.2, Umid, 9 Dec): no second,
                  // different "start here" on the Part 2 tile, so a new student sees one way in, not three.
                  parts={startHere ? tiles : tiles.map((t) => (t.part === "Part 2" ? { ...t, recommendation: "Part 2 dan boshlang · darajangizni eng tez ko’rsatadi" } : t))}
                  className="order-7 lg:order-none lg:col-span-2"
                />
                <RecentAttemptsCard flags={flags} rows={recent} mock={mock} className="order-6 lg:order-none lg:col-start-1 lg:row-start-3" />
                <BiggestFixPreviewCard className="order-4 lg:order-none lg:col-start-2 lg:row-start-3" />
              </>
            ) : null /* A teacher's Home is their classes: no student "Imtihon qismlari" card ("Tavsiya etiladi", "shows your level fastest"). */}
            {askPart2Feedback && <FeedbackCard kind="part2_lessons" className="order-last lg:col-span-2" />}
            {/* After a first finished lesson the invite sits high on phones, right under the first card (owner, 12 Dec: at the
                bottom nobody saw it); before that it waits at the bottom: there is nothing to recommend yet. */}
            {!columns && inviteCard}
            {!mock && <GrowthLinks className="order-last lg:col-span-2" />}
          </main>
          {/* Cefro bilan suhbat floats over the page, in reach of the thumb, not one more card (owner, 27 Dec). */}
          {((talk && !isTeacher) || (mock && query.suhbat === "1")) && <VoiceChatFab />}
        </div>
      </div>
    </div>
  );
}
