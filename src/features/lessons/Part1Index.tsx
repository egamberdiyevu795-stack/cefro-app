import Link from "next/link";
import { Card, DemoLabel, Icon, cx, styles } from "@/components/ds";
import type { LessonProgress } from "@/domain/lessons/progress";
import { Part1Progress } from "./Part1Progress";

/** `/learn?part=1`: the two halves of Part 1 as rows (same card style as the Darslar tab), each opening its lessons map. */
export function Part1Index({ owner, server, demo, backHref, part11Href, part12Href }: { owner: string; server?: LessonProgress; demo: boolean; backHref: string; part11Href: string; part12Href: string }) {
  return (
    <div className="min-h-dvh bg-page font-ui text-fg" data-testid="part1-index">
      <div className="mx-auto w-full max-w-xl px-4 pb-10">
        <header className="flex h-14 items-center gap-1 pt-2">
          <Link
            href={backHref}
            aria-label="Darslar"
            data-testid="part1-back"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-well hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Icon name="chevronLeft" size={22} />
          </Link>
          <h1 className="min-w-0 flex-1 text-title font-semibold tracking-[-0.01em]">Part 1</h1>
        </header>
        {demo && <DemoLabel variant="lesson" className="mb-3 bg-card" />}
        <Card aria-label="Part 1 darslari">
          <ul className="-my-1 divide-y divide-line">
            {(
              [
                ["1.1", part11Href],
                ["1.2", part12Href],
              ] as const
            ).map(([half, href]) => (
              <li key={half}>
                <Link href={href} className={cx("flex min-h-14 items-center gap-3 py-2.5 hover:text-fg", styles.FOCUS_RING)} data-testid={`part${half.replace(".", "")}-lessons-link`}>
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                    <Icon name="book" size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold text-fg">Part {half}</span>
                    <Part1Progress owner={owner} server={server} half={half} />
                  </span>
                  <Icon name="chevronDown" size={16} className="-rotate-90 text-fg-subtle" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
