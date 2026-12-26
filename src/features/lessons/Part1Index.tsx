import { Card, DemoLabel, PageTitle, cx } from "@/components/ds";
import type { LessonProgress } from "@/domain/lessons/progress";
import { PART_NAMES } from "@/features/dashboard/progress";
import { COURSE_CARD, COURSE_LIST, CourseRow } from "./CourseRow";
import { Part1Progress } from "./Part1Progress";

/** `/learn?part=1`: the two halves of Part 1, the same rows and cards as the Darslar tab, each opening its lessons map. */
export function Part1Index({ owner, server, demo, part11Href, part12Href }: { owner: string; server?: LessonProgress; demo: boolean; part11Href: string; part12Href: string }) {
  return (
    <div className="grid grid-cols-1 gap-4" data-testid="part1-index">
      {demo && <DemoLabel variant="lesson" className="justify-self-start bg-card" />}
      <PageTitle>Part 1</PageTitle>
      <Card aria-label="Part 1 darslari" className={COURSE_CARD}>
        <ul className={cx(COURSE_LIST, "lg:grid-cols-2")}>
          <CourseRow part="1.1" name={PART_NAMES["1.1"]} href={part11Href} testId="part11-lessons-link">
            <Part1Progress owner={owner} server={server} half="1.1" />
          </CourseRow>
          <CourseRow part="1.2" name={PART_NAMES["1.2"]} href={part12Href} testId="part12-lessons-link">
            <Part1Progress owner={owner} server={server} half="1.2" />
          </CourseRow>
        </ul>
      </Card>
    </div>
  );
}
