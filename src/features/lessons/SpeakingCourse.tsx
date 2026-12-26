import { Card, PageTitle, cx } from "@/components/ds";
import type { LessonProgress } from "@/domain/lessons/progress";
import { PART_NAMES } from "@/features/dashboard/progress";
import { COURSE_CARD, COURSE_LIST, CourseRow } from "./CourseRow";
import { IntroProgress } from "./IntroProgress";
import { Part1Progress } from "./Part1Progress";
import { Part2Progress } from "./Part2Progress";
import { Part3Progress } from "./Part3Progress";

/**
 * The Darslar tab (`/lessons`): the speaking course, part by part. "Speakingga tanishtiruv" (spec 11 Dec: the first lesson
 * every new student sees) opens /learn/speaking-intro. Part 1 (one row like the others: it opens /learn?part=1, a page with
 * the two halves), Part 2 (the Part 2 lessons map, /learn) and Part 3 (/learn/part-3) open their lessons maps.
 */
export function SpeakingCourse({ introHref, part1Href, part2Href, part3Href, owner, demo, server }: { introHref: string; part1Href: string; part2Href: string; part3Href: string; owner: string; demo: boolean; server?: LessonProgress }) {
  return (
    <div className="grid grid-cols-1 gap-4" data-testid="lesson-list">
      <PageTitle>Darslar</PageTitle>
      <Card aria-label="Speaking darslari" className={COURSE_CARD}>
        <ul className={cx(COURSE_LIST, "lg:grid-cols-3")}>
          <CourseRow wide icon="book" name="Speakingga tanishtiruv" href={introHref} testId="intro-lesson-link" itemTestId="course-intro">
            <IntroProgress owner={owner} server={server} />
          </CourseRow>
          <CourseRow part="1" name={`${PART_NAMES["1.1"]} · ${PART_NAMES["1.2"]}`} href={part1Href} testId="part1-lessons-link" itemTestId="course-part1">
            <Part1Progress owner={owner} server={server} half="1" />
          </CourseRow>
          <CourseRow part="2" name={PART_NAMES["2"]} href={part2Href} testId="part2-lessons-link" itemTestId="course-part2">
            <Part2Progress owner={owner} demo={demo} server={server} />
          </CourseRow>
          <CourseRow part="3" name={PART_NAMES["3"]} href={part3Href} testId="part3-lessons-link" itemTestId="course-part3">
            <Part3Progress owner={owner} demo={demo} server={server} />
          </CourseRow>
        </ul>
      </Card>
    </div>
  );
}
