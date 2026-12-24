"use client";

import { Card, PillButton, SegmentBar } from "@/components/ds";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { mockLink } from "@/features/demo/demo-mode";
import type { LessonProgress } from "@/domain/lessons/progress";
import { PART11_MAP, PART12_MAP, PART2_MAP, PART3_MAP } from "@/content/lesson-flow/map";
import { SPEAKING_INTRO } from "@/content/lesson-flow/speaking-intro";
import { useLessonProgress } from "./LessonsMap";
import { homeLesson, type HomeLesson } from "./home-lesson";

/** Approved by Umid 9 Dec: the line under the card while the student has not chosen a part (today's default, Part 1.2). */
export const START_HERE_LINE = "Qayerdan boshlashni bilmasangiz, Part 1.2 dan boshlang.";

// Approved by Umid 11 Dec: the lessons card's lines for a new student and for a lesson left halfway, and its button.
export const LESSONS_CARD_COPY = {
  intro: "Birinchi dars: Speakingga tanishtiruv",
  continue: (name: string) => `Tugallanmagan dars: ${name}`,
  continueButton: "Davom etish",
  /** Approved by Umid 24 Dec: the tag on Home's main lesson card. */
  today: "Bugun",
};

/** Each part's lessons map. */
const MAP_HREF: Record<ExamPartId, string> = { "1.1": "/learn?part=1.1", "1.2": "/learn?part=1.2", "2": "/learn", "3": "/learn/part-3" };
const MAPS = { "1.1": PART11_MAP, "1.2": PART12_MAP, "2": PART2_MAP, "3": PART3_MAP } as const;

function line(lesson: HomeLesson): string {
  switch (lesson.kind) {
    case "intro":
      return LESSONS_CARD_COPY.intro;
    case "continue":
      return LESSONS_CARD_COPY.continue(lesson.name);
    case "next": {
      const l = MAPS[lesson.part].find((x) => x.step === lesson.step);
      return `${lesson.partLabel} · ${lesson.doneInPart} / ${lesson.total} tugallandi · keyingisi: ${l?.label ?? ""}${l?.part ? ` (${l.part})` : ""}`;
    }
    case "all-done":
      return `${lesson.partLabel} · hammasi tugallandi`;
  }
}

/**
 * Home: the way into "Darslar" (spec 11 Dec). A new student: Speakingga tanishtiruv. A lesson left halfway: "Davom etish"
 * opens it on the screen where it was left. Otherwise: how far the student is in the part they chose (homeLesson).
 * The button is grey: the page's one black button is elsewhere (it opens the same lesson for a new student).
 */
export function LessonsCard({
  owner,
  demo,
  className,
  server,
  main = false,
}: {
  owner: string;
  demo: boolean;
  className?: string;
  server?: LessonProgress;
  /** Home's main action (23 Dec): the next lesson with the page's black button, which opens the lesson itself. */
  main?: boolean;
}) {
  const progress = useLessonProgress(owner, server);
  const lesson = progress ? homeLesson({ done: progress.done, resumeAt: progress.resumeAt, start: progress.start }) : null;
  const href = !lesson || lesson.kind === "intro" ? "/lessons" : lesson.kind === "continue" ? lesson.href : MAP_HREF[lesson.part];
  if (main && lesson && lesson.kind !== "all-done") {
    const map = lesson.kind === "next" ? MAPS[lesson.part] : Object.values(MAPS).find((m) => m.some((l) => l.step === lesson.step));
    const at = map?.find((l) => l.step === lesson.step);
    const minutes = lesson.kind === "intro" ? SPEAKING_INTRO.minutes : at?.minutes;
    const doneInPart = map?.filter((l) => progress?.done[l.step]).length ?? 0;
    return (
      <Card className={className} data-testid="lessons-card" data-lesson={lesson.kind} data-main="1" lang="uz">
        <p className="flex items-center justify-between gap-3">
          <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-label font-semibold text-accent-strong">{LESSONS_CARD_COPY.today}</span>
          {minutes !== undefined && <span className="text-label text-fg-muted">{minutes} daqiqa</span>}
        </p>
        <h2 className="mt-3 text-title font-semibold tracking-[-0.01em] text-fg" data-testid="lessons-card-line">
          {lesson.name}
        </h2>
        {map && (
          <>
            <SegmentBar filled={doneInPart} total={map.length} className="mt-4" />
            <p className="mt-2 text-label text-fg-muted">
              {doneInPart} / {map.length} tugallandi
            </p>
          </>
        )}
        <PillButton href={mockLink(lesson.href, demo)} size="lg" className="mt-4 w-full">
          {lesson.kind === "continue" ? LESSONS_CARD_COPY.continueButton : "Darsni boshlash"}
        </PillButton>
        {/* A brand-new student has one way on; the list of lessons waits until they have done the first. */}
        {lesson.kind !== "intro" && (
          <PillButton href={mockLink("/lessons", demo)} variant="quiet" className="mt-2 w-full">
            Darslarni ochish
          </PillButton>
        )}
      </Card>
    );
  }
  return (
    <Card className={className} data-testid="lessons-card" data-lesson={lesson?.kind}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0" lang="uz">
          <h2 className="text-body font-semibold">Darslar</h2>
          <p className="mt-0.5 text-label text-fg-muted" data-testid="lessons-card-line">
            {lesson ? line(lesson) : "Speaking darslari"}
          </p>
          {lesson?.kind === "next" && lesson.part === "1.2" && !progress?.start && <p className="mt-1 text-label text-fg">{START_HERE_LINE}</p>}
        </div>
        <PillButton href={mockLink(href, demo)} variant="quiet" className="shrink-0">
          {lesson?.kind === "continue" ? LESSONS_CARD_COPY.continueButton : "Darslarni ochish"}
        </PillButton>
      </div>
    </Card>
  );
}
