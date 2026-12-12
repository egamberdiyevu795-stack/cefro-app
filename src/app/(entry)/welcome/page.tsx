import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Card, DemoLabel } from "@/components/ds";
import { SPEAKING_INTRO_STEP } from "@/content/lesson-flow/speaking-intro";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";
import { EntryFrame, EntryHeading } from "@/features/entry/EntryFrame";
import { WelcomeActions } from "@/features/entry/WelcomeActions";
import { WELCOME, greetingName } from "@/features/entry/welcome";
import { TeacherAvatar } from "@/features/lesson-flow/LessonHelp";
import { homeLesson } from "@/features/lesson-flow/home-lesson";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { findCurrentUserId, isSignedIn } from "@/server/identity/current-user";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";

export const metadata: Metadata = { title: "Xush kelibsiz", robots: { index: false } };

const INTRO_HREF = `/learn/${SPEAKING_INTRO_STEP}`;

/**
 * Welcome (owner, 12 Dec): where a new account lands after sign-up (the register page's default), before the first lesson.
 * It says that a short intro lesson comes next, shows what the lesson chat looks like, and lets the student start it
 * ("Boshlash", the one black button) or go Home ("Keyinroq").
 *
 * Only for a student who has not started any lesson yet. Anyone else goes on at once: signed out → sign-up; a teacher →
 * Home; a student with lesson progress (e.g. a visitor who did the intro before signing up) → the lesson Home would open.
 * `?mock=1`: the demo greeting ("Aziza"), no database.
 */
export default async function WelcomePage(props: PageProps<"/welcome">) {
  const query = await props.searchParams;
  const mock = isMockQuery(query);
  let name: string | null = "Aziza";
  if (!mock) {
    const [signedIn, userId] = await Promise.all([isSignedIn(), findCurrentUserId()]);
    if (!signedIn || !userId) redirect("/register");
    const [row, progress] = await Promise.all([
      (await getDb()).select({ name: users.name, role: users.role }).from(users).where(eq(users.id, userId)).get(),
      readLessonProgress(userId),
    ]);
    if (row?.role === "teacher") redirect("/dashboard");
    const lesson = homeLesson({
      done: progress.done,
      resumeAt: Object.fromEntries(Object.entries(progress.resume).map(([step, r]) => [step, r.at])),
      start: progress.start?.part,
    });
    if (lesson.kind !== "intro") redirect(lesson.kind === "all-done" ? "/dashboard" : lesson.href);
    name = greetingName(row?.name);
  }

  return (
    <EntryFrame mock={mock}>
      {mock && <DemoLabel variant="entry" className="w-fit bg-card" />}
      <section className="space-y-3">
        <EntryHeading>{WELCOME.heading(name)}</EntryHeading>
        <p className="text-lead text-fg-muted">{WELCOME.line}</p>
      </section>
      {/* A small, still picture of the lesson chat, so its messages are expected. Not interactive. */}
      <Card className="!p-4" data-testid="welcome-preview">
        <p className="mb-3 text-label font-medium text-fg-muted">{WELCOME.previewTitle}</p>
        <div className="space-y-2 rounded-tile bg-page p-3" aria-hidden="true">
          <div className="flex items-end gap-2">
            <TeacherAvatar />
            <p className="max-w-[85%] rounded-2xl rounded-bl-md bg-card px-3.5 py-2 text-body">{WELCOME.previewMessage}</p>
          </div>
          <div className="flex gap-2 pl-8">
            {WELCOME.previewOptions.map((option) => (
              <span key={option} className="flex items-center gap-2 rounded-tile border-2 border-fg-subtle bg-card px-3 py-1.5 text-label font-medium">
                <span className="size-3.5 rounded-full border-2 border-fg-subtle" />
                {option}
              </span>
            ))}
          </div>
        </div>
        <p className="mt-3 text-body text-fg-muted">{WELCOME.previewCaption}</p>
      </Card>
      <WelcomeActions startHref={mockLink(INTRO_HREF, mock)} laterHref={mockLink("/dashboard", mock)} />
    </EntryFrame>
  );
}
