import Link from "next/link";
import { Card, Icon, cx, styles } from "@/components/ds";
import type { LessonProgress } from "@/domain/lessons/progress";
import { Part2Progress } from "./Part2Progress";
import { Part1Progress } from "./Part1Progress";
import { Part3Progress } from "./Part3Progress";
import { IntroProgress } from "./IntroProgress";

/**
 * The Darslar tab (`/lessons`): the speaking course, part by part. "Speakingga tanishtiruv" (spec 11 Dec: the first lesson
 * every new student sees) opens /learn/speaking-intro. Part 1 (one row like the others: it opens /learn?part=1, a page with
 * the two halves), Part 2 (the Part 2 lessons map, /learn) and Part 3 (/learn/part-3) open their lessons maps.
 */
export function SpeakingCourse({ introHref, part1Href, part2Href, part3Href, owner, demo, server }: { introHref: string; part1Href: string; part2Href: string; part3Href: string; owner: string; demo: boolean; server?: LessonProgress }) {
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 lg:mx-0" data-testid="lesson-list">
      <h1 className="text-heading font-semibold tracking-[-0.01em] text-fg">Darslar</h1>
      <Card aria-label="Speaking darslari">
        <ul className="-my-1 divide-y divide-line">
          <li data-testid="course-intro" data-state="open">
            <Link href={introHref} className={cx("flex min-h-16 items-center gap-3 py-3 hover:text-fg", styles.FOCUS_RING)} data-testid="intro-lesson-link">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-well text-body font-semibold text-fg" aria-hidden="true">
                <Icon name="book" size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-fg">Speakingga tanishtiruv</span>
                <IntroProgress owner={owner} server={server} />
              </span>
              <Icon name="chevronDown" size={16} className="-rotate-90 text-fg-subtle" />
            </Link>
          </li>
          <li data-testid="course-part1" data-state="open">
            <Link href={part1Href} className={cx("flex min-h-16 items-center gap-3 py-3 hover:text-fg", styles.FOCUS_RING)} data-testid="part1-lessons-link">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-well text-body font-semibold text-fg" aria-hidden="true">
                1
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-fg">Part 1</span>
                <Part1Progress owner={owner} server={server} half="1" />
              </span>
              <Icon name="chevronDown" size={16} className="-rotate-90 text-fg-subtle" />
            </Link>
          </li>
          <li data-testid="course-part2" data-state="open">
            <Link href={part2Href} className={cx("flex min-h-16 items-center gap-3 py-3 hover:text-fg", styles.FOCUS_RING)} data-testid="part2-lessons-link">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-well text-body font-semibold text-fg" aria-hidden="true">
                2
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-fg">Part 2</span>
                <Part2Progress owner={owner} demo={demo} server={server} />
              </span>
              <Icon name="chevronDown" size={16} className="-rotate-90 text-fg-subtle" />
            </Link>
          </li>
          <li data-testid="course-part3" data-state="open">
            <Link href={part3Href} className={cx("flex min-h-16 items-center gap-3 py-3 hover:text-fg", styles.FOCUS_RING)} data-testid="part3-lessons-link">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-well text-body font-semibold text-fg" aria-hidden="true">
                3
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-fg">Part 3</span>
                <Part3Progress owner={owner} demo={demo} server={server} />
              </span>
              <Icon name="chevronDown" size={16} className="-rotate-90 text-fg-subtle" />
            </Link>
          </li>
        </ul>
      </Card>
    </div>
  );
}
