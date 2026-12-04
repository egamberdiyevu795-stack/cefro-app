import Link from "next/link";
import { Card, Icon, cx, styles } from "@/components/ds";
import type { LessonProgress } from "@/domain/lessons/progress";
import { Part2Progress } from "./Part2Progress";
import { Part3Progress } from "./Part3Progress";

/**
 * The Darslar tab (`/lessons`): the speaking course, part by part. Only Part 2 has lessons yet (it opens the Part 2
 * lessons map, /learn) and so does Part 3 (/learn/part-3); the other parts are listed in grey as "Tez kunda" and cannot be opened. Part 1 is one entry
 * with its two halves (1.1 and 1.2) inside.
 */
const SOON: Record<string, { title: string; sub?: string }> = {
  intro: { title: "Speakingga tanishtiruv", sub: "Imtihon qanday o’tadi va qanday baholanadi" },
  part1: { title: "Part 1", sub: "1.1 · 1.2" },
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

export function SpeakingCourse({ part2Href, part3Href, owner, demo, server }: { part2Href: string; part3Href: string; owner: string; demo: boolean; server?: LessonProgress }) {
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 lg:mx-0" data-testid="lesson-list">
      <h1 className="text-title font-medium tracking-[-0.01em] text-fg">Darslar</h1>
      <Card aria-label="Speaking darslari">
        <ul className="-my-1 divide-y divide-line">
          <SoonRow id="intro" />
          <SoonRow id="part1" />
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
