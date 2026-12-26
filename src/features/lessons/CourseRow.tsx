import Link from "next/link";
import { Icon, PartNumber, cx, styles, type IconName } from "@/components/ds";

/** The list the rows stand in: one white card on phones; on desktop the card dissolves and each row is a card of its own. */
export const COURSE_CARD = "lg:bg-transparent! lg:p-0! lg:shadow-none!";
export const COURSE_LIST = "-my-1 divide-y divide-line lg:my-0 lg:grid lg:gap-4 lg:divide-y-0";

/**
 * One way into lessons (Darslar and Part 1): a line in the list on phones, a card led by its number on desktop, the same card
 * as a part on Home and Mashq. The name is the part's own name: the number is already said, once, by the number.
 */
export function CourseRow({ href, part, icon, name, testId, itemTestId, wide = false, children }: { href: string; /** "1", "1.2"… ; without it the row shows `icon`. */ part?: string; icon?: IconName; name: string; testId: string; itemTestId?: string; /** Desktop: the whole row, no big number (Speakingga tanishtiruv). */ wide?: boolean; /** The progress line. */ children: React.ReactNode }) {
  return (
    <li data-testid={itemTestId} data-state="open" className={cx("lg:overflow-hidden lg:rounded-card lg:bg-card lg:shadow-card", wide && "lg:col-span-full")}>
      <Link href={href} className={cx("group flex min-h-16 items-center gap-3 py-3 hover:text-fg lg:h-full lg:flex-wrap lg:p-6", styles.FOCUS_RING)} data-testid={testId}>
        {part && <PartNumber part={part} className="mb-1 hidden w-full lg:block" />}
        <span className={cx("inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-well text-body font-semibold text-fg", part && "lg:hidden")} aria-hidden="true">
          {part ?? <Icon name={icon ?? "book"} size={18} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold text-fg">
            {part && <span className="sr-only">Part {part}: </span>}
            {name}
          </span>
          {children}
        </span>
        <Icon name="chevronRight" size={18} className="text-fg-subtle transition-transform duration-300 group-hover:translate-x-1" />
      </Link>
    </li>
  );
}
