"use client";

import { useState } from "react";
import { Icon, PillButton, cx, styles } from "@/components/ds";
import type { ReportItem } from "./teacher-report";

export function LessonLink({ item, className }: { item: ReportItem; className?: string }) {
  return (
    <PillButton href={item.lessonHref} variant="quiet" icon="book" className={cx("w-full sm:w-auto", className)} label={item.lesson.title}>
      {item.lesson.title}
    </PillButton>
  );
}

/** One more problem: its line only, until tapped; then its quote, action and lesson. */
export function OtherItem({ item }: { item: ReportItem }) {
  const [open, setOpen] = useState(false);
  return (
    <li data-report-item={item.key} className="rounded-tile bg-well">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cx("flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-body font-medium text-fg", styles.FOCUS_RING)}
      >
        <span>{item.problem}</span>
        <Icon name="chevronDown" size={18} className={cx("shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="grid gap-2 px-3 pb-3">
          {item.quote && (
            <blockquote lang="en" className="border-l-2 border-line pl-3 text-body text-fg">
              “{item.quote}”
            </blockquote>
          )}
          {item.action && <p className="text-body text-fg">➜ {item.action}</p>}
          <LessonLink item={item} />
        </div>
      )}
    </li>
  );
}

/** "I **think** people…": the parts the AI changed in bold, the student's own words plain. */
export function BoldMarked({ text }: { text: string }) {
  const parts = text.split("**");
  if (parts.length % 2 === 0) return <>{text.replaceAll("**", "")}</>;
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="font-semibold">
            {part}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}
