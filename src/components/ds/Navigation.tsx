import Link from "next/link";
import { cx } from "./cx";
import { Icon, type IconName } from "./Icon";
import { NavPill } from "./NavPill";
import { FOCUS_RING, NAV_ITEM_ACTIVE, NAV_ITEM_IDLE, TEXT_ACTION } from "./styles";

export type NavItem = { href: string; label: string; icon: IconName };

/**
 * One navigation icon, always a real link. Active = grey pill with a dark glyph (never black: the page's own
 * black button is the only black control on screen); inactive = grey glyph.
 */
export function SidebarItem({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link href={item.href} aria-label={item.label} aria-current={active ? "page" : undefined} title={item.label} className={NAV_LINK}>
      <NavGlyph icon={item.icon} label={item.label} active={active} />
    </Link>
  );
}

/** The link around a nav item: on phones an icon with its name under it, from 768 px the icon alone (the rail). */
export const NAV_LINK = cx("flex min-w-0 flex-col items-center gap-0.5 rounded-icon md:min-w-11", FOCUS_RING);

/**
 * The icon square and, on phones, its name (owner, 15 Dec: students took Mashq's locked AI practice for the lessons; with
 * icons alone the two tabs cannot be told apart).
 */
export function NavGlyph({ icon, label, active }: { icon: IconName; label: string; active: boolean }) {
  return (
    <>
      <span className={cx("relative flex h-8 w-14 max-w-full items-center justify-center rounded-full transition-colors md:size-11", active ? NAV_ITEM_ACTIVE : NAV_ITEM_IDLE)} aria-hidden="true">
        {active && <NavPill />}
        <Icon name={icon} size={20} className="relative" />
      </span>
      <span aria-hidden="true" className={cx("max-w-full truncate text-[11px] leading-tight md:hidden", active ? "font-semibold text-fg" : "text-fg-muted")}>
        {label}
      </span>
    </>
  );
}

/** Left icon rail from 768 px (laptops, also at 150% zoom, and tablets); a fixed bottom bar on phones. Same items, same grey active square. `last` = an extra item at the end (account). */
export function Sidebar({
  items,
  activeHref,
  last,
}: {
  items: readonly NavItem[];
  activeHref: string;
  last?: React.ReactNode;
}) {
  return (
    <nav
      aria-label="Asosiy"
      className={cx(
        "fixed inset-x-0 bottom-0 z-10 border-t border-line bg-card px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2",
        "md:static md:border-0 md:bg-transparent md:p-0",
      )}
    >
      <ul className="flex items-start md:items-center md:flex-col md:justify-start md:gap-3">
        {items.map((item) => (
          <li key={item.label} className="min-w-0 flex-1 md:flex-none">
            {/* The path decides (mock mode adds ?mock=1 to every link). */}
            <SidebarItem item={item} active={item.href.split(/[?#]/)[0] === activeHref} />
          </li>
        ))}
        {last && <li className="min-w-0 flex-1 md:flex-none">{last}</li>}
      </ul>
    </nav>
  );
}

/** Top bar: quiet text actions on the right. */
export function TopBar({ actions }: { actions: React.ReactNode }) {
  return <div className="flex h-12 items-center justify-end gap-4">{actions}</div>;
}

/** A quiet text action with a small grey glyph, for the top bar. */
export function TopBarLink({ href, icon, children }: { href: string; icon: IconName; children: string }) {
  return (
    <Link href={href} className={cx("hidden sm:inline-flex", TEXT_ACTION)}>
      <Icon name={icon} size={16} className="text-fg-subtle" />
      {children}
    </Link>
  );
}
