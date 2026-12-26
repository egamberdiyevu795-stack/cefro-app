"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Icon, cx, styles } from "@/components/ds";
import { backTarget, noteReplace, usePreviousUrl } from "./nav-trail";

/** The round ‹ of every back control: 44 px, white on the grey page, so it reads as a button. */
export const BACK_CIRCLE =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-card text-fg shadow-card transition-[background-color,scale] duration-150 ease-settle";

type Props = {
  /** The page above this one: used when the student did not come from a page of the app (a link in Telegram, a reload). */
  href: string;
  label: string;
  /** Only the ‹, where the page's title stands right beside it. The name is still read out. */
  iconOnly?: boolean;
  testId?: string;
  className?: string;
};

/**
 * The one back control of the app (docs/design-system.md, "Going back"). It returns to the page the student came from and
 * says its name; without one it opens the page above. Both ways the phone's back button never leads back here again.
 */
export function BackLink(props: Props) {
  return (
    <Suspense fallback={<View {...props} />}>
      <SmartBackLink {...props} />
    </Suspense>
  );
}

function SmartBackLink(props: Props) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const here = query ? `${pathname}?${query}` : pathname;
  const target = backTarget(here, usePreviousUrl(here), props);
  return <View {...props} href={target.href} label={target.label} visited={target.visited} />;
}

function View({ href, label, iconOnly = false, testId = "back-link", className, visited = false }: Props & { visited?: boolean }) {
  return (
    <Link
      href={href}
      replace
      aria-label={iconOnly ? label : undefined}
      data-testid={testId}
      onNavigate={(event) => {
        if (visited) {
          event.preventDefault();
          window.history.back();
        } else noteReplace();
      }}
      className={cx("group inline-flex min-h-11 max-w-full items-center gap-3 rounded-full text-body font-medium text-fg", styles.FOCUS_RING, className)}
    >
      <span className={cx(BACK_CIRCLE, "group-hover:bg-well group-active:scale-[0.94]")}>
        <Icon name="chevronLeft" size={22} />
      </span>
      {!iconOnly && <span className="truncate pr-2">{label}</span>}
    </Link>
  );
}
