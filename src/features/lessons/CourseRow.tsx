import Link from "next/link";
import { Icon, PartNumber, cx, styles, type IconName } from "@/components/ds";

/** The list the rows stand in: one white card on phones; on desktop the card dissolves and each row is a card of its own. */
export const COURSE_CARD = "lg:bg-transparent! lg:p-0! lg:shadow-none!";
export const COURSE_LIST = "-my-1 divide-y divide-line lg:my-0 lg:grid lg:gap-4 lg:divide-y-0";

/**
 * One way into lessons (Darslar and Part 1): a line in the list on phones, a card led by its number on desktop, the same card
 * as a part on Home and Mashq. The title is "Part 2", the word students and the exam use (owner, 27 Dec), never the
 * part's Uzbek name alone.
 */
export function CourseRow({ id, href, part, icon, name, testId, itemTestId, wide = false, end, children }: { id?: string; /** Null: not open yet, the row is no link. */ href: string | null; /** "1", "1.2"… ; without it the row shows `icon`. */ part?: string; icon?: IconName; /** Only for a row without a part. */ name?: string; testId: string; itemTestId?: string; /** Desktop: the whole row, no big number (Speakingga tanishtiruv). */ wide?: boolean; /** Instead of the ›: the free or paid label on Mashq. */ end?: React.ReactNode; /** The progress line. */ children: React.ReactNode }) {
  const row = "group flex min-h-16 items-center gap-3 py-3 lg:relative lg:h-full lg:flex-wrap lg:content-start lg:p-6";
  const body = (
    <>
        {part && <PartNumber part={part} className="mb-1 hidden w-full lg:block" />}
        <span className={cx("inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-well text-body font-semibold text-fg", part && "lg:hidden")} aria-hidden="true">
          {part ?? <Icon name={icon ?? "book"} size={18} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold text-fg">
            {part ? `Part ${part}` : name}
          </span>
          {children}
        </span>
        {/* Desktop: a label stands in the top corner, level with the number, so the name keeps the whole width. */}
        {end ? <span className="shrink-0 lg:absolute lg:right-6 lg:top-6">{end}</span> : (href !== null && <Icon name="chevronRight" size={18} className="text-fg-subtle transition-transform duration-300 group-hover:translate-x-1" />)}
    </>
  );
  return (
    <li id={id} data-testid={itemTestId} data-state={href === null ? "soon" : "open"} className={cx("lg:overflow-hidden lg:rounded-card lg:bg-card lg:shadow-card", wide && "lg:col-span-full")}>
      {href === null ? (
        <div className={row}>{body}</div>
      ) : (
        <Link href={href} className={cx(row, "hover:text-fg", styles.FOCUS_RING)} data-testid={testId}>
          {body}
        </Link>
      )}
    </li>
  );
}
