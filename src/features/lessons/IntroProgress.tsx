"use client";

import { SPEAKING_INTRO_STEP } from "@/content/lesson-flow/speaking-intro";
import type { LessonProgress } from "@/domain/lessons/progress";
import { useLessonProgress } from "@/features/lesson-flow/LessonsMap";
import { PartProgressLine } from "./PartProgressLine";

/** Under "Speakingga tanishtiruv" in Darslar: done or not, like the parts (one lesson, 3 minutes, as Home and the lesson itself say). */
export function IntroProgress({ owner, server }: { owner: string; server?: LessonProgress }) {
  const progress = useLessonProgress(owner, server);
  const done = progress?.done[SPEAKING_INTRO_STEP] ? 1 : 0;
  return <PartProgressLine done={done} total={1} minutes={done ? 0 : 3} testId="intro-progress" />;
}
