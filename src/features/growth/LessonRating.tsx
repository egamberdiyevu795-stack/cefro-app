"use client";

import { useState } from "react";
import { cx, styles } from "@/components/ds";
import { GROWTH_COPY } from "@/content/copy/growth";
import { lessonRatingKind } from "@/domain/growth/feedback";
import { growthEvent } from "./events";

const STARS = [1, 2, 3, 4, 5] as const;

/**
 * "Bu dars qanchalik foydali bo‘ldi?" ★★★★★ at the end of every lesson (Umid, 8 Dec). One tap sends it; optional, never blocks the
 * lesson's own button. Only for signed-in students (the server answers 401 otherwise, and the stars then just stay quiet).
 * One rating per account and lesson: a second tap changes nothing on the server.
 */
export function LessonRating({ step }: { step: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const t = GROWTH_COPY;

  async function rate(stars: number) {
    if (picked !== null) return;
    setPicked(stars);
    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ kind: lessonRatingKind(step), rating: stars }),
      });
      growthEvent("feedback_sent", { kind: "lesson", step, rating: stars });
    } catch {
      // Optional: a lost rating never bothers the student.
    }
  }

  return (
    <div className="flex flex-col items-center gap-1" data-testid="lesson-rating">
      <p className="text-label text-fg-muted">{picked === null ? t.lessonRatingQuestion : t.lessonRatingThanks}</p>
      <div role="radiogroup" aria-label={t.lessonRatingQuestion} className="flex gap-1">
        {STARS.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={picked === n}
            aria-label={t.lessonRatingStar(n)}
            disabled={picked !== null}
            onClick={() => void rate(n)}
            className={cx("inline-flex size-10 items-center justify-center rounded-full text-title leading-none", picked !== null && n <= picked ? "text-fg" : "text-fg-subtle", picked === null && "hover:bg-well", styles.FOCUS_RING)}
            data-testid={`lesson-star-${n}`}
          >
            ★
          </button>
        ))}
      </div>
    </div>
  );
}
