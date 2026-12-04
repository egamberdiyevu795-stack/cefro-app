import Link from "next/link";
import { Card, Icon, cx, styles } from "@/components/ds";
import type { LessonProgress } from "@/domain/lessons/progress";
import { Part2Progress } from "./Part2Progress";
import { Part1Progress } from "./Part1Progress";
import { Part3Progress } from "./Part3Progress";

/**
 * The Darslar tab (`/lessons`): the speaking course, part by part. Part 1 (one entry with its two halves: 1.1 opens
 * /learn?part=1.1, 1.2 opens /learn?part=1.2), Part 2 (the Part 2 lessons map, /learn) and Part 3 (/learn/part-3) open
 * their lessons maps; the introduction is still grey "Tez kunda" and cannot be opened.
 */
const SOON: Record<string, { title: string; sub?: string }> = {
  intro: { title: "Speakingga tanishtiruv", sub: "Imtihon qanday o’tadi va qanday baholanadi" },
};

function SoonRow({ id }: { id: keyof typeof SOON }) {
  const row = SOON[id];
  return (
    <li data-testid={`course-${id}`} data-state="soon">
      <div className="flex min-h-14 items-center gap-3 py-2.5 text-fg-muted">
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-well">
          <Icon name="book" size={16} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold">{row.title}</span>
          {row.sub && <span className="block text-caption">{row.sub}</span>}
        </span>
        <span className="shrink-0 rounded-full bg-well px-2.5 py-1 text-caption font-medium">Tez kunda</span>
      </div>
    </li>
  );
}

export function SpeakingCourse({ part11Href, part12Href, part2Href, part3Href, owner, demo, server }: { part11Href: string; part12Href: string; part2Href: string; part3Href: string; owner: string; demo: boolean; server?: LessonProgress }) {
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 lg:mx-0" data-testid="lesson-list">
      <h1 className="text-title font-medium tracking-[-0.01em] text-fg">Darslar</h1>
      <Card aria-label="Speaking darslari">
        <ul className="-my-1 divide-y divide-line">
          <SoonRow id="intro" />
          <li data-testid="course-part1" data-state="open">
            <p className="flex items-center gap-3 pt-2.5 text-body font-semibold text-fg">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                <Icon name="book" size={16} />
              </span>
              Part 1
            </p>
            <ul className="divide-y divide-line pl-11">
              {(
                [
                  ["1.1", part11Href],
                  ["1.2", part12Href],
                ] as const
              ).map(([half, href]) => (
                <li key={half}>
                  <Link href={href} className={cx("flex min-h-12 items-center gap-3 py-2 hover:text-fg", styles.FOCUS_RING)} data-testid={`part${half.replace(".", "")}-lessons-link`}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-body font-semibold text-fg">Part {half}</span>
                      <Part1Progress owner={owner} server={server} half={half} />
                    </span>
                    <Icon name="chevronDown" size={16} className="-rotate-90 text-fg-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          </li>
          <li data-testid="course-part2" data-state="open">
            <Link href={part2Href} className={cx("flex min-h-14 items-center gap-3 py-2.5 hover:text-fg", styles.FOCUS_RING)} data-testid="part2-lessons-link">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                <Icon name="book" size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-fg">Part 2</span>
                <Part2Progress owner={owner} demo={demo} server={server} />
              </span>
              <Icon name="chevronDown" size={16} className="-rotate-90 text-fg-subtle" />
            </Link>
          </li>
          <li data-testid="course-part3" data-state="open">
            <Link href={part3Href} className={cx("flex min-h-14 items-center gap-3 py-2.5 hover:text-fg", styles.FOCUS_RING)} data-testid="part3-lessons-link">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                <Icon name="book" size={16} />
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
