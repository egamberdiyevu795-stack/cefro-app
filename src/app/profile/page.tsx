import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Card, DemoLabel, PillButton } from "@/components/ds";
import { ACCOUNT_COPY } from "@/content/copy/account";
import { GROWTH_COPY } from "@/content/copy/growth";
import { lessonCount } from "@/domain/lessons/count";
import { EMPTY_PROGRESS } from "@/domain/lessons/progress";
import { RoleSwitch } from "@/features/profile/RoleSwitch";
import { SettingRow } from "@/features/profile/SettingRow";
import { ChangePassword } from "@/features/settings/ChangePassword";
import { DELETE_STEP_PARAM } from "@/features/settings/deleted";
import { signedInJustNow } from "@/server/account/fresh-sign-in";
import { telegramBotName } from "@/server/auth/telegram-plugin";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";
import { adminRoleOf, type AdminRole } from "@/server/access/admin";
import { accessSummary } from "@/server/access/access-store";
import type { Left } from "@/domain/access";
import { userCode } from "@/domain/pricing/offer";
import { formatDate } from "@/features/history/view-model";
import { CreditsCard } from "@/features/profile/CreditsCard";
import { deletedItems, type DeleteProof } from "@/domain/account";
import { FEATURE_FLAGS } from "@/config/features";
import { addDays, examDateState, MAX_DAYS_AHEAD, todayIn, type ExamDateState } from "@/domain/exam-date";
import { ExamDate } from "@/features/dashboard/ExamDate";
import { isMockQuery } from "@/features/demo/demo-mode";
import { AccountCard, ConsentCard, LeaveCard, SettingsCard } from "@/features/profile/sections";
import { parseConsentPreview, type ConsentRecord } from "@/domain/consent";
import { readOwnConsent } from "@/server/consent/consent";
import { asDemoTeacher, isDemoTeacherQuery, studentLinks } from "@/features/teacher/links";
import { MyClasses, TeacherLinkCard, type MembershipView } from "@/features/teacher/sections";
import { mockLink } from "@/features/demo/demo-mode";
import { DEMO_CLASS, DEMO_TEACHER } from "@/server/demo/demo-teacher";
import { teacherLive } from "@/server/teacher/release";
import { listMemberships, userRole } from "@/server/teacher/teacher-store";
import { currentLevel } from "@/features/profile/view-model";
import { levelTarget } from "@/server/dashboard/target";
import { AppShell } from "@/features/shell/AppShell";
import { GrowthLinks } from "@/features/growth/GrowthLinks";
import { InviteBody, InviteCounter } from "@/features/growth/InviteCard";
import { readInviteCard } from "@/server/growth/invites";
import { readAccount, type AccountInfo } from "@/server/account/account-store";
import { listAttemptHistory } from "@/server/attempts/attempt-service";
import { cookies } from "next/headers";
import { EXAM_DEVICE_COOKIE } from "@/server/identity/user-cookie";
import { assertServerConfigured } from "@/server/config/boot-check";
import { demoAccount, demoAttempts, demoExamDate } from "@/server/demo/demo-data";
import { readExamDate } from "@/server/exam-date/exam-date-store";
import { findCurrentUserId } from "@/server/identity/current-user";

/** Mock mode: the demo student has finished the first Part 2 lessons. */
const DEMO_LESSONS_DONE: Record<string, number> = { "part-2-lesson-0": 1, "part-2-lesson-1": 1, "part-2-lesson-2": 1, "part-2-lesson-3a": 1 };

export const metadata: Metadata = { title: "Hisob" };

/*
 * The Account page, opened directly by the Account tab (Profile and Settings merged, approved by Asadbek on
 * 2026-11-07; `/settings` redirects here). Top to bottom:
 *   (a) who and where they stand: name (editable), email or Telegram, current level (the same level, target and basis as Home;
 *       never invented), the exam date (the dashboard's editor and rules), lessons finished, member since, practice attempts;
 *   (b) lessons, mocks and retries left, the user code, the prices;
 *   (c) settings, one line each, opened by a tap: invite, classes, password (only where there is one), teaching;
 *   (d) Sign out, then Delete my account, last and small.
 * (Rebuilt 25 Dec: one long page of open forms before, and a Telegram account could neither delete itself nor read its own
 * details: its placeholder email was shown and the delete step asked for a password it never had.)
 * Only the caller's own data (`findCurrentUserId`, the History rule). A visitor without an account sees their browser's
 * attempts, level, lessons and exam date under Create account / Sign in; no settings and no delete.
 *
 * `?mock=1`: the demo student (server/demo/demo-data.ts) through the same code. No configuration check, no cookie, no
 * database, no API call: nothing is saved or changed. "Namuna rejimi. O’zgarishlar saqlanmaydi."
 *
 * Teacher view (docs/teacher-plan.md): a student's "Sinflaringiz" (S3, grey "Sinfga qo’shilish"); a teacher's quiet link to
 * Your classes on Home. Real accounts only once the Teacher view is on (parent consent); in mock mode always:
 * `&joined=DEMO42` shows the demo class after Share, `&as=teacher` is the demo teacher.
 *
 * Pilot consent (CONSENT_REQUIRED on): a read-only "Yozib olishga rozilik" section for a signed-in account, after the
 * account. Mock mode shows it only with `&consent=waiting|granted|withdrawn` (a made-up record).
 */
export default async function AccountPage(props: PageProps<"/profile">) {
  const query = await props.searchParams;
  await connection();
  const now = new Date();
  const mock = isMockQuery(query);

  let account: AccountInfo;
  let attempts;
  let stored;
  let lessonsDone = EMPTY_PROGRESS.done;
  let proof: DeleteProof = "password";
  // Teacher view: null = not shown (the owner turned the Teacher view off with TEACHER_LIVE=false).
  let classes: { role: "teacher" } | { role: "student"; memberships: MembershipView[] } | null = null;
  let consent: ConsentRecord | null = null;
  // The admin panel's link, for the owner and the access managers (server/access/admin.ts).
  let adminRole: AdminRole | null = null;
  // Credits (domain/credits.ts): the user code and the balances, for a signed-in account (mock mode: the demo's).
  let credits: { userCode: string; mocksLeft: Left | null; retriesLeft: Left | null; plan?: { checksLeft: number; until: string } | null } | null = null;
  // The signed-in account whose invite card is shown (never in mock mode).
  let invite: Awaited<ReturnType<typeof readInviteCard>> = null;
  const demoTeacher = mock && isDemoTeacherQuery(query);
  if (mock) {
    account = demoTeacher ? { ...demoAccount(now), name: DEMO_TEACHER.name, email: "teacher@example.com" } : demoAccount(now);
    attempts = demoTeacher ? [] : await demoAttempts(now);
    stored = demoExamDate(now);
    lessonsDone = DEMO_LESSONS_DONE;
    // `&telegram=1`: the demo student as a Telegram account (no email, no password).
    if (query.telegram === "1" && account.kind === "registered") {
      account = { ...account, email: null, telegram: { username: "aziza_k" }, hasPassword: false };
      proof = "telegram";
    }
    credits = demoTeacher ? null : { userCode: "demo1234", mocksLeft: 4, retriesLeft: 2 };
    consent = demoTeacher ? null : parseConsentPreview(typeof query.consent === "string" ? query.consent : undefined, now);
    classes = demoTeacher
      ? { role: "teacher" }
      : {
          role: "student",
          memberships:
            query.joined === DEMO_CLASS.joinCode
              ? [{ id: "demo-member", className: DEMO_CLASS.name, teacherName: DEMO_TEACHER.name, shownName: "O’quvchi", sharedAt: now.toISOString(), ended: false, needsUpgrade: query.legacy === "1", hasPin: false }]
              : [],
        };
  } else {
    // The exam laptop's device session never reaches an account page (the proxy answers first; this is the second lock).
    if ((await cookies()).get(EXAM_DEVICE_COOKIE)) notFound();
    assertServerConfigured();
    const userId = await findCurrentUserId();
    account = await readAccount(userId);
    attempts = userId ? await listAttemptHistory(userId) : [];
    stored = userId ? await readExamDate(userId) : { examDate: null, examDateSkippedAt: null };
    if (userId) lessonsDone = (await readLessonProgress(userId)).done;
    if (account.kind === "registered" && !account.hasPassword) proof = (await signedInJustNow(now)) ? "telegram" : "telegram_again";
    consent = account.kind === "registered" ? await readOwnConsent(userId) : null;
    adminRole = userId && account.kind === "registered" ? await adminRoleOf(userId) : null;
    if (userId && account.kind === "registered") invite = await readInviteCard(userId);
    if (userId && account.kind === "registered") {
      const summary = await accessSummary(userId, now);
      credits = summary.limited
        ? { userCode: userCode(userId), mocksLeft: summary.mocksLeft, retriesLeft: summary.retriesLeft, plan: summary.planUntil ? { checksLeft: summary.planChecksLeft, until: formatDate(summary.planUntil.toISOString()) } : null }
        : { userCode: userCode(userId), mocksLeft: null, retriesLeft: null };
    }
    if (userId && account.kind === "registered" && teacherLive()) {
      classes =
        (await userRole(userId)) === "teacher"
          ? { role: "teacher" }
          : { role: "student", memberships: (await listMemberships(userId)).map((m) => ({ ...m, ended: m.endedBy !== null })) };
    }
  }

  const today = todayIn(now);
  const isTeacher = classes?.role === "teacher";
  return (
    <AppShell flags={FEATURE_FLAGS} account={mock ? "mock" : "real"} back={false} activeHref="/profile" demoTeacher={demoTeacher}>
      {mock && <DemoLabel variant="changes" className="mb-4 bg-card" />}
      <h1 className="mb-4 text-heading font-semibold tracking-[-0.01em] text-fg">Hisob</h1>
      {/* Desktop: who the student is on the left, what they can change on the right. */}
      <div className="mx-auto grid max-w-2xl gap-4 lg:mx-0 lg:max-w-none lg:grid-cols-2 lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
        <AccountCard
          account={account}
          attempts={attempts.length}
          level={currentLevel(attempts, { target: levelTarget(), now })}
          lessons={lessonCount(lessonsDone)}
          exam={<ExamDate state={accountExamState(examDateState(stored, now))} today={today} max={addDays(today, MAX_DAYS_AHEAD)} variant="inline" demo={mock} />}
          mock={mock}
          showLevel={!isTeacher}
        />
        {credits && !isTeacher && <CreditsCard {...credits} pricingHref={mock ? "/pricing?manba=profil&mock=1" : "/pricing?manba=profil"} />}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
        {adminRole && (
          <Card className="flex items-center justify-between gap-4" data-testid="admin-link">
            <div className="min-w-0">
              <p className="text-body font-semibold text-fg">Admin</p>
              <p className="text-label text-fg-muted">Overview, students{adminRole === "owner" ? ", new users, share links and feedback" : ""}.</p>
            </div>
            <PillButton href="/admin" variant="quiet" className="shrink-0">
              Open admin
            </PillButton>
          </Card>
        )}
        {consent && <ConsentCard record={consent} />}
        {isTeacher && <TeacherLinkCard href={demoTeacher ? asDemoTeacher("/dashboard") : "/dashboard"} mock={mock} />}
        {account.kind === "registered" && (classes?.role === "student" || account.hasPassword || (invite && !isTeacher)) && (
          <SettingsCard>
            {invite && !isTeacher && (
              <SettingRow title={GROWTH_COPY.inviteTitle} value={<InviteCounter invite={invite} />} testId="setting-invite">
                <InviteBody invite={invite} where="profile" />
              </SettingRow>
            )}
            {classes?.role === "student" && (
              // Open for a student who is in a class: what the teacher sees, and the way out, are never hidden.
              <SettingRow title={ACCOUNT_COPY.classes} value={classes.memberships.find((m) => !m.ended)?.className ?? ACCOUNT_COPY.classesNone} open={classes.memberships.length > 0} testId="setting-classes">
                <MyClasses memberships={classes.memberships} joinHref={mockLink(studentLinks.join, mock)} accountHref={mockLink(studentLinks.account, mock)} demo={mock} />
              </SettingRow>
            )}
            {account.hasPassword && (
              <SettingRow title="Parolni o’zgartirish" testId="setting-password">
                <ChangePassword demo={mock} />
              </SettingRow>
            )}
            {/* A student can become a teacher here: nobody approves it (the role opens no student's work). Last: most people
                here are students. */}
            {classes?.role === "student" && (
              <SettingRow title={ACCOUNT_COPY.becomeTeacher} testId="become-teacher-card">
                <RoleSwitch role="student" mock={mock} />
              </SettingRow>
            )}
          </SettingsCard>
        )}
        {account.kind === "registered" && (
          <LeaveCard mock={mock} items={deletedItems(teacherLive(), account.hasPassword)} proof={proof} bot={mock ? null : telegramBotName()} openDelete={query[DELETE_STEP_PARAM] === "1"} />
        )}
        {!mock && <GrowthLinks />}
        </div>
      </div>
    </AppShell>
  );
}

/**
 * The Account page never asks "Imtihoningiz qachon?" unprompted (that question belongs to the dashboard): no date reads
 * "Not set · Add exam date", as after Skip. A passed date still asks for the next one; a set date has Edit and, inside
 * it, Remove date.
 */
function accountExamState(state: ExamDateState): ExamDateState {
  return state.kind === "ask" ? { kind: "skipped" } : state;
}
