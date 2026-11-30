import Link from "next/link";
import { Card, CardHeader, Icon, PillButton, StatRow, Thumb, cx, styles } from "@/components/ds";
import { NO_LONGER_IN_CLASS } from "@/domain/teacher/rules";
import { AttemptRow } from "@/features/history/sections";
import { formatDate } from "@/features/history/view-model";
import { RoleSwitch } from "@/features/profile/RoleSwitch";
import { ClassPinControl, ConfirmAction, JoinCodeCard, ShareMoreCard } from "./actions";
import { ClassMocksCard, type ClassMockSummary } from "@/features/exam-laptop/ClassMocksCard";
import { countText, studentCountText, type ClassSummary, type CommonProblem, type StudentDetail, type StudentRow } from "./view-model";

/*
 * Teacher view sections (docs/teacher-plan.md, section 2), built only from components/ds and the design-system tokens.
 * Values come from view-model.ts. `href` builds a link for the mode (mock mode keeps ?mock=1).
 */

type Href = (path: string) => string;

/* ------------------------------------------------------------------------------------------------ T1 Your classes */

/** At the top of a teacher's Home: one row per class, and the page's one black button, "Sinf ochish". */
export function YourClassesCard({ classes, newClassHref, classHref, className }: { classes: readonly ClassSummary[]; newClassHref: string; classHref: (id: string) => string; className?: string }) {
  return (
    <Card aria-labelledby="classes-title" className={className} data-testid="your-classes">
      <CardHeader id="classes-title" title="Sinflaringiz" action={<PillButton href={newClassHref} icon="plus">Sinf ochish</PillButton>} />
      {classes.length === 0 ? (
        <p className="text-body text-fg-muted">Hali sinflar yo’q</p>
      ) : (
        <ul className="-my-1">
          {classes.map((c, i) => (
            <li key={c.id}>
              <Link href={classHref(c.id)} className={cx("-mx-2 flex items-center gap-3 rounded-tile px-2 py-2.5 transition-colors hover:bg-well", styles.FOCUS_RING)}>
                <Thumb tone={(((i % 4) + 1) as 1 | 2 | 3 | 4)} size={30}>
                  <Icon name="layers" size={14} />
                </Thumb>
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-fg sm:truncate">{c.name}</span>
                  <span className="block text-caption text-fg-muted">
                    {studentCountText(c.students)} · Last activity {c.lastActivity}
                  </span>
                </span>
                <Icon name="chevronDown" size={16} className="-rotate-90 text-fg-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------------------------------------------- T3 Class overview */

export function ClassOverview({
  classId,
  name,
  joinCode,
  problems,
  students,
  classMocks,
  href,
  demo,
}: {
  classId: string;
  name: string;
  joinCode: string;
  problems: readonly CommonProblem[];
  students: readonly StudentRow[];
  /** The class's class mocks (exam laptop), newest first. */
  classMocks: readonly ClassMockSummary[];
  href: { student: (memberId: string) => string; lesson: (slug: string) => string; afterClose: string; examStart: string; examResults: (classMockId: string) => string };
  demo: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.44fr)] lg:items-start">
      <div className="flex flex-wrap items-center justify-between gap-3 lg:col-span-2">
        <h1 className="text-title font-medium tracking-[-0.01em] text-fg">{name}</h1>
        {/* The page's one black button (docs/v1-plan.md section 5, T3): Copy join code is grey now. */}
        <PillButton href={href.examStart} icon="mic" size="lg" className="w-full sm:w-auto">
          Imtihon noutbukini boshlash
        </PillButton>
      </div>
      <Card aria-label="Qo’shilish kodi" className="lg:col-start-2 lg:row-start-2">
        <JoinCodeCard code={joinCode} classId={classId} demo={demo} primary={false} />
      </Card>
      <div className="flex flex-col gap-4 lg:col-start-1 lg:row-start-2 lg:row-span-2">
        <CommonProblemsCard problems={problems} lessonHref={href.lesson} />
        <ClassMocksCard mocks={classMocks} resultsHref={href.examResults} />
        <StudentsCard students={students} studentHref={href.student} />
        {/* Under the student list, away from the everyday controls, so it is never next to Copy join code. */}
        <div className="px-1 pt-2">
          <ConfirmAction
            testId="close-class"
            label="Sinfni yopish"
            title={`Close ${name}?`}
            text={
              <>
                <p>Barcha o’quvchilar sinfdan chiqadi va siz ularning urinishlariga kira olmaysiz. Kod ishlamay qoladi.</p>
                <p className="mt-1">Baholaringiz faqat anonim raqamlar juftligi sifatida saqlanadi.</p>
              </>
            }
            confirmLabel="Sinfni yopish"
            request={{ url: `/api/teacher/classes/${encodeURIComponent(classId)}/close`, method: "POST" }}
            then={href.afterClose}
            demo={demo}
            demoDone="Namuna rejimi: sinf endi yopilgan bo’lardi. Hech narsa o’zgarmadi."
          />
        </div>
      </div>
    </div>
  );
}

export function CommonProblemsCard({ problems, lessonHref }: { problems: readonly CommonProblem[]; lessonHref: (slug: string) => string }) {
  return (
    <Card aria-labelledby="problems-title" data-testid="common-problems">
      <CardHeader id="problems-title" title="Eng ko’p uchraydigan muammolar" />
      {problems.length === 0 ? (
        <p className="text-body text-fg-muted">O’quvchining ulashilgan javobi baholangach, muammolar shu yerda chiqadi.</p>
      ) : (
        <ol className="-my-1 divide-y divide-line">
          {problems.map((p) => (
            <li key={p.label} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
              <span className="min-w-0">
                <span className="block text-body font-semibold text-fg">{p.label}</span>
                <span className="block text-label text-fg-muted">{countText(p)}</span>
              </span>
              {p.lesson && (
                <PillButton href={lessonHref(p.lesson.slug)} variant="quiet" size="sm" icon="book" label={`Lesson: ${p.lesson.title}`}>
                  Dars
                </PillButton>
              )}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

/** The student list's columns on wide screens: student, level, last mock, biggest fix. */
const STUDENT_COLUMNS = "md:grid-cols-[minmax(0,1.6fr)_3.5rem_minmax(0,1fr)_minmax(0,1.3fr)]";

function StudentsCard({ students, studentHref }: { students: readonly StudentRow[]; studentHref: (memberId: string) => string }) {
  return (
    <Card aria-labelledby="students-title" data-testid="students">
      <CardHeader id="students-title" title="O’quvchilar" action={<span className="text-label text-fg-muted">{studentCountText(students.length)}</span>} />
      {students.length === 0 ? (
        <p className="text-body text-fg-muted">Hali o’quvchilar yo’q. Ular bu sinf bilan ulashgach, shu yerda chiqadi.</p>
      ) : (
        <>
          {/* Wide screens: one line per student under column titles, so a class of 10+ scans at a glance. Phones: the
              same cells stacked, each with its own label. */}
          <div aria-hidden="true" className={cx("hidden px-2 pb-2 text-caption text-fg-muted md:grid", STUDENT_COLUMNS)}>
            <span>O’quvchi</span>
            <span>Daraja</span>
            <span>Oxirgi mock</span>
            <span>Asosiy tuzatish</span>
          </div>
          <ul className="-my-1 divide-y divide-line">
            {students.map((s, i) => (
              <li key={s.memberId}>
                <Link
                  href={studentHref(s.memberId)}
                  className={cx("-mx-2 flex items-start gap-3 rounded-tile px-2 py-3 transition-colors hover:bg-well md:mx-0 md:block", styles.FOCUS_RING)}
                  data-testid="student-row"
                >
                  <span className={cx("min-w-0 flex-1 md:grid md:items-center md:gap-x-4", STUDENT_COLUMNS)}>
                    <span className="flex min-w-0 items-center gap-3">
                      <Thumb tone={(((i % 4) + 1) as 1 | 2 | 3 | 4)} size={30}>
                        <Icon name="user" size={14} />
                      </Thumb>
                      <span className="min-w-0">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-body font-semibold text-fg">{s.name}</span>
                          <span className="shrink-0 text-body font-medium text-fg md:hidden">{s.level}</span>
                        </span>
                        <span className="block text-label text-fg-muted">
                          {s.attempts} {s.attempts === 1 ? "attempt" : "attempts"} · Last practice {s.lastPractice}
                        </span>
                        {s.scopeNote && (
                          <span className="block text-label text-fg-muted" data-testid="scope-note">
                            {s.scopeNote}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="hidden text-body font-medium text-fg md:block">{s.level}</span>
                    <span className="mt-0.5 block text-label text-fg md:mt-0" data-testid="last-mock">
                      <span className="text-fg-muted md:sr-only">Oxirgi mock: </span>
                      {s.lastMock}
                    </span>
                    <span className="mt-0.5 block text-label text-fg md:mt-0">
                      <span className="text-fg-muted md:sr-only">Asosiy tuzatish: </span>
                      {s.biggestFix}
                      {/* Only when there is one: a row of "Retry goal: —" for every student who never retried is noise. */}
                      {s.retryGoal !== "—" && <span className="block text-fg-muted">Retry goal: {s.retryGoal}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

/* --------------------------------------------------------------------------------------------------- T4 Student */

export function StudentView({
  detail,
  classId,
  memberId,
  latestHref,
  latestLabel,
  attemptHref,
  mockHref,
  afterRemove,
  demo,
}: {
  detail: StudentDetail;
  classId: string;
  memberId: string;
  latestHref: string | null;
  /** "Oxirgi mockni ochish" when the student has a mock, else "Oxirgi urinishni ochish". */
  latestLabel: string;
  attemptHref: Href;
  mockHref: Href;
  afterRemove: string;
  demo: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.44fr)] lg:items-start">
      <Card aria-labelledby="student-title" className="lg:col-span-2">
        <p className="text-caption text-fg-muted">Shu sinf o’quvchisi</p>
        <h1 id="student-title" className="mt-1 text-title font-medium tracking-[-0.01em] text-fg">
          {detail.name}
        </h1>
        <p className="mt-3 text-caption text-fg-muted">Hozirgi darajasi</p>
        <p className="text-stat font-light tracking-[-0.02em] text-fg" data-testid="student-level">
          {detail.level}
        </p>
        <p className="mt-1 text-caption text-fg-muted">Faqat ulashilgan javoblardan</p>
        {detail.scopeNote && (
          <p className="mt-1 text-caption text-fg-muted" data-testid="scope-note">
            {detail.scopeNote}
          </p>
        )}
        {latestHref && (
          <div className="mt-5">
            <PillButton href={latestHref} icon="play">
              {latestLabel}
            </PillButton>
          </div>
        )}
      </Card>
      <Card aria-labelledby="skills-title" className="lg:col-start-2">
        <CardHeader id="skills-title" title="Ko’nikmalar" />
        {detail.skills.length ? (
          <dl className="flex flex-col gap-2">
            {detail.skills.map((s) => (
              <StatRow key={s.name} label={s.name} value={s.level} />
            ))}
          </dl>
        ) : (
          <p className="text-body text-fg-muted">Ulashilgan javob baholangach, ko’nikmalar chiqadi.</p>
        )}
      </Card>
      {detail.mockRows.length > 0 && (
        <Card aria-labelledby="mocks-title" className="lg:col-start-1 lg:row-start-2" data-testid="student-mocks">
          <CardHeader id="mocks-title" title="Mocklar" action={<span className="text-label text-fg-muted">{detail.mockRows.length}</span>} />
          <ul className="-my-1">
            {detail.mockRows.map((row, i) => (
              <AttemptRow key={row.id} row={{ ...row, href: mockHref(row.id) }} tone={(((i % 4) + 1) as 1 | 2 | 3 | 4)} />
            ))}
          </ul>
        </Card>
      )}
      <Card aria-labelledby="attempts-title" className={cx("lg:col-start-1", detail.mockRows.length > 0 ? "lg:row-start-3" : "lg:row-start-2")} data-testid="student-attempts">
        <CardHeader id="attempts-title" title="Alohida urinishlar" action={<span className="text-label text-fg-muted">{detail.rows.length}</span>} />
        {detail.rows.length ? (
          <ul className="-my-1">
            {detail.rows.map((row, i) => (
              <AttemptRow key={row.id} row={{ ...row, href: attemptHref(row.id) }} tone={(((i % 4) + 1) as 1 | 2 | 3 | 4)} />
            ))}
          </ul>
        ) : (
          <p className="text-body text-fg-muted">Hali alohida urinishlar yo’q. Faqat qo’shilgandan keyingi javoblar ulashiladi.</p>
        )}
        {/* Under their attempts, inside the card, not a loose red link below the page. */}
        <div className="mt-4 border-t border-line pt-3">
          <ConfirmAction
          testId="remove-student"
          label="Sinfdan chiqarish"
          title={`Remove ${detail.name}?`}
          text={
            <>
              <p>Ularning urinishlariga kira olmaysiz. Ular Hisob sahifasida &ldquo;{NO_LONGER_IN_CLASS}&rdquo; deb ko’radi.</p>
              <p className="mt-1">Baholaringiz faqat anonim raqamlar juftligi sifatida saqlanadi.</p>
            </>
          }
          confirmLabel="Olib tashlash"
          request={{ url: `/api/teacher/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(memberId)}`, method: "DELETE" }}
          then={afterRemove}
          demo={demo}
          demoDone={`Namuna rejimi: ${detail.name} endi chiqarilgan bo’lardi. Hech narsa o’zgarmadi.`}
          />
        </div>
      </Card>
    </div>
  );
}

/* --------------------------------------------------------------------------------------- S3 My classes (Account) */

export interface MembershipView {
  id: string;
  className: string;
  teacherName: string;
  shownName: string;
  sharedAt: string;
  ended: boolean;
  /** An old Share wording, not upgraded or declined: one "Yozuvlarni ham ulashasizmi?" card. */
  needsUpgrade?: boolean;
  /** The student has set a class PIN for the exam laptop. */
  hasPin?: boolean;
}

/**
 * The student's classes on the Account page: teacher, class, the name shown, "Sharing since 07.11.26", a quiet Leave
 * class (confirm card). Closed or removed: "Siz endi bu sinfda emassiz." "Sinfga qo’shilish" is grey: the Account page
 * keeps its own black button.
 */
export function MyClassesCard({ memberships, joinHref, accountHref, demo }: { memberships: readonly MembershipView[]; joinHref: string; accountHref: string; demo: boolean }) {
  return (
    <Card aria-labelledby="my-classes-title" data-testid="my-classes">
      <CardHeader id="my-classes-title" title="Sinflaringiz" />
      {memberships.length === 0 ? (
        <p className="text-body text-fg-muted">Mashqlaringizni ustoz bilan ulashing: u bergan kodni kiriting.</p>
      ) : (
        <ul className="-my-1 divide-y divide-line">
          {memberships.map((m) => (
            <li key={m.id} className="py-3" data-testid="membership">
              <p className="text-body font-semibold text-fg">
                {m.teacherName} · {m.className}
              </p>
              {m.ended ? (
                <p className="mt-0.5 text-body text-fg">{NO_LONGER_IN_CLASS}</p>
              ) : (
                <>
                  <p className="mt-0.5 text-label text-fg-muted">
                    Ko’rsatiladigan ism: <span className="text-fg">{m.shownName}</span> · Sharing since {formatDate(m.sharedAt)}
                  </p>
                  <ClassPinControl memberId={m.id} hasPin={Boolean(m.hasPin)} demo={demo} />
                  {m.needsUpgrade && <ShareMoreCard memberId={m.id} teacherName={m.teacherName} className="min-h-9" demo={demo} />}
                  <div className="mt-1">
                    <ConfirmAction
                      testId="leave-class"
                      label="Sinfdan chiqish"
                      title={`Leave ${m.className}?`}
                      text={
                        <>
                          <p>Ustozingiz hamma narsaga kirish huquqini yo’qotadi.</p>
                          <p className="mt-1">Baholashni yaxshilash uchun ustozingiz va bizning bahomizni anonim raqamlar juftligi sifatida saqlaymiz. U sizga bog’lanmaydi.</p>
                        </>
                      }
                      confirmLabel="Sinfdan chiqish"
                      request={{ url: `/api/classes/${encodeURIComponent(m.id)}/leave`, method: "POST" }}
                      then={accountHref}
                      demo={demo}
                      demoDone={`Namuna rejimi: siz endi ${m.className} sinfidan chiqqan bo’lardingiz. Hech narsa o’zgarmadi.`}
                    />
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 border-t border-line pt-4">
        <PillButton href={joinHref} variant="quiet" icon="plus">
          Sinfga qo’shilish
        </PillButton>
      </div>
    </Card>
  );
}

/** A teacher's quiet link to Your classes on the Account page. */
export function TeacherLinkCard({ href, mock }: { href: string; mock: boolean }) {
  return (
    <Card aria-labelledby="teacher-title">
      <CardHeader id="teacher-title" title="O’qitish" />
      <Link href={href} className={cx(styles.SMALL_ACTION, "min-h-9")} data-testid="your-classes-link">
        <Icon name="layers" size={14} />
        Sinflaringiz
      </Link>
      <div className="mt-4 border-t border-line pt-3">
        <RoleSwitch role="teacher" mock={mock} />
      </div>
    </Card>
  );
}

/** The student's way in: this account can become a teacher account, with no approval. */
export function BecomeTeacherCard({ mock }: { mock: boolean }) {
  return (
    <Card aria-labelledby="become-teacher-title" data-testid="become-teacher-card">
      <CardHeader id="become-teacher-title" title="O’qitish" />
      <RoleSwitch role="student" mock={mock} />
    </Card>
  );
}
