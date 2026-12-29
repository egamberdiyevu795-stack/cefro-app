"use client";

import Link from "next/link";
import { Icon, cx, styles } from "@/components/ds";
import { growthEvent } from "@/features/growth/events";
import { keepExamRange } from "./exam-range";
import { START } from "./start";

/** The start page's answers: one tap keeps the answer and opens the first lesson (no second button to press). */
export function StartQuestion({ lessonHref }: { lessonHref: string }) {
  return (
    <ul className="space-y-3">
      {START.options.map(([id, label], i) => (
        <li key={id}>
          <Link
            href={lessonHref}
            // The same lesson behind every answer: fetched once, so a tap opens it at once on mobile data.
            prefetch={i === 0 ? true : false}
            onClick={() => {
              keepExamRange(id);
              growthEvent("exam_range_picked", { range: id });
            }}
            data-testid={`start-${id}`}
            className={cx("flex min-h-14 items-center justify-between gap-3 rounded-card bg-card px-5 text-lead font-medium text-fg shadow-card hover:bg-well", styles.FOCUS_RING)}
          >
            {label}
            <span className="text-fg-muted"><Icon name="chevronRight" /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
