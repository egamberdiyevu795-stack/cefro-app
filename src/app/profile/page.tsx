import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Card, DemoLabel, PillButton } from "@/components/ds";
import { adminRoleOf, type AdminRole } from "@/server/access/admin";
import { accessSummary } from "@/server/access/access-store";
import type { Left } from "@/domain/access";
import { userCode } from "@/domain/pricing/offer";
import { CreditsCard } from "@/features/profile/CreditsCard";
import { deletedItems } from "@/domain/account";
import { FEATURE_FLAGS, PRICING_PAGE } from "@/config/features";
import { addDays, examDateState, MAX_DAYS_AHEAD, todayIn, type ExamDateState } from "@/domain/exam-date";
import { ExamDate } from "@/features/dashboard/ExamDate";
import { isMockQuery } from "@/features/demo/demo-mode";
import { AccountCard, ConsentCard, DeleteCard, SignInCard } from "@/features/profile/sections";
import { parseConsentPreview, type ConsentRecord } from "@/domain/consent";
import { readOwnConsent } from "@/server/consent/consent";
import { asDemoTeacher, isDemoTeacherQuery, studentLinks } from "@/features/teacher/links";
import { BecomeTeacherCard, MyClassesCard, TeacherLinkCard, type MembershipView } from "@/features/teacher/sections";
import { mockLink } from "@/features/demo/demo-mode";
import { DEMO_CLASS, DEMO_TEACHER } from "@/server/demo/demo-teacher";
import { teacherLive } from "@/server/teacher/release";
import { listMemberships, userRole } from "@/server/teacher/teacher-store";
import { currentLevel } from "@/features/profile/view-model";
import { levelTarget } from "@/server/dashboard/target";
import { AppShell } from "@/features/shell/AppShell";
import { GrowthLinks } from "@/features/growth/GrowthLinks";
import { InviteCard } from "@/features/growth/InviteCard";
import { readInviteCard } from "@/server/growth/invites";
import { readAccount, type AccountInfo } from "@/server/account/account-store";
import { listAttemptHistory } from "@/server/attempts/attempt-service";
import { cookies } from "next/headers";
import { EXAM_DEVICE_COOKIE } from "@/server/identity/user-cookie";
import { assertServerConfigured } from "@/server/config/boot-check";
import { demoAccount, demoAttempts, demoExamDate } from "@/server/demo/demo-data";
import { readExamDate } from "@/server/exam-date/exam-date-store";
import { findCurrentUserId } from "@/server/identity/current-user";

export const metadata: Metadata = { title: "Hisob" };

/*
 * The Account page, opened directly by the Account tab (Profile and Settings merged, approved by Asadbek on
 * 2026-11-07; `/settings` redirects here). Top to bottom:
 *   (a) name (editable), email (shown), current level (the same level, target and basis as Home; never invented), member since,
 *       number of practice attempts;
 *   (b) the exam date (the dashboard's editor and rules);
 *   (c) Change password, then Sign out;
 *   (d) Delete my account, last, in its own section.
 * Only the caller's own data (`findCurrentUserId`, the History rule). A visitor without an account sees their browser's
 * attempts, level and exam date, then Sign in / Create account; no password or delete sections.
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
  // Teacher view: null = not shown (the owner turned the Teacher view off with TEACHER_LIVE=false).
  let classes: { role: "teacher" } | { role: "student"; memberships: MembershipView[] } | null = null;
  let consent: ConsentRecord | null = null;
  // The admin panel's link, for the owner and the access managers (server/access/admin.ts).
  let adminRole: AdminRole | null = null;
  // Credits (domain/credits.ts): the user code and the balances, for a signed-in account (mock mode: the demo's).
  let credits: { userCode: string; mocksLeft: Left | null; retriesLeft: Left | null } | null = null;
  // The signed-in account whose invite card is shown (never in mock mode).
  let invite: Awaited<ReturnType<typeof readInviteCard>> = null;
  const demoTeacher = mock && isDemoTeacherQuery(query);
  if (mock) {
    account = demoTeacher ? { ...demoAccount(now), name: DEMO_TEACHER.name, email: "teacher@example.com" } : demoAccount(now);
    attempts = demoTeacher ? [] : await demoAttempts(now);
    stored = demoExamDate(now);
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
    consent = account.kind === "registered" ? await readOwnConsent(userId) : null;
    adminRole = userId && account.kind === "registered" ? await adminRoleOf(userId) : null;
    if (userId && account.kind === "registered") invite = await readInviteCard(userId);
    if (userId && account.kind === "registered") {
      const summary = await accessSummary(userId, now);
      credits = summary.limited
        ? { userCode: userCode(userId), mocksLeft: summary.mocksLeft, retriesLeft: summary.retriesLeft }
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
  const signedIn = account.kind === "registered";
  return (
    <AppShell flags={FEATURE_FLAGS} account={mock ? "mock" : "real"} back={false} activeHref="/profile" demoTeacher={demoTeacher}>
      {mock && <DemoLabel variant="changes" className="mb-4 bg-card" />}
      <h1 className="mb-4 text-title font-medium tracking-[-0.01em] text-fg">Hisob</h1>
      <div className="mx-auto flex max-w-2xl flex-col gap-4 lg:mx-0">
        <AccountCard
          account={account}
          attempts={attempts.length}
          level={currentLevel(attempts, { target: levelTarget(), now })}
          mock={mock}
          showLevel={classes?.role !== "teacher"}
        />
        {credits && classes?.role !== "teacher" && <CreditsCard {...credits} pricingHref={mock ? "/pricing?mock=1" : PRICING_PAGE ? "/pricing" : null} />}
        {invite && classes?.role !== "teacher" && <InviteCard invite={invite} where="profile" />}
        {!mock && <GrowthLinks />}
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
        <ExamDate state={accountExamState(examDateState(stored, now))} today={today} max={addDays(today, MAX_DAYS_AHEAD)} variant="card" demo={mock} />
        {classes?.role === "teacher" && <TeacherLinkCard href={demoTeacher ? asDemoTeacher("/dashboard") : "/dashboard"} mock={mock} />}
        {classes?.role === "student" && (
          <MyClassesCard memberships={classes.memberships} joinHref={mockLink(studentLinks.join, mock)} accountHref={mockLink(studentLinks.account, mock)} demo={mock} />
        )}
        {/* A student with an account can become a teacher here: nobody approves it (the role opens no student's work). It
            comes after the student's own classes: most people here are students. */}
        {classes?.role === "student" && signedIn && <BecomeTeacherCard mock={mock} />}
        <SignInCard signedIn={signedIn} mock={mock} />
        {signedIn && <DeleteCard mock={mock} items={deletedItems(teacherLive())} />}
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
