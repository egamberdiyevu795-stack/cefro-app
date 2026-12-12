"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { PillButton, cx, styles } from "@/components/ds";
import { growthEvent } from "@/features/growth/events";
import { WELCOME } from "./welcome";

/**
 * The welcome screen's two ways on: the page's one black button "Boshlash" (the intro lesson) and a small, quiet "Keyinroq" (owner, 12 Dec: barely there, so the eye goes to "Boshlash"; the lesson's ✕ is another way out)
 * (Home, whose lessons card then offers the same intro). PostHog: welcome_shown once, then welcome_started or welcome_later.
 */
export function WelcomeActions({ startHref, laterHref }: { startHref: string; laterHref: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    growthEvent("welcome_shown");
  }, []);
  return (
    <div className="flex flex-col items-center gap-2">
      <PillButton href={startHref} size="lg" prefetch className="w-full" onClick={() => growthEvent("welcome_started")}>
        {WELCOME.start}
      </PillButton>
      <Link
        href={laterHref}
        onClick={() => growthEvent("welcome_later")}
        data-testid="welcome-later"
        className={cx("inline-flex min-h-11 items-center px-2 text-caption text-fg-muted", styles.FOCUS_RING)}
      >
        {WELCOME.later}
      </Link>
    </div>
  );
}
