"use client";

import { useState } from "react";
import { cx, styles } from "@/components/ds";
import { track } from "@/features/speaking-practice/lib/analytics";
import { EXPLAIN_COPY } from "./copy";
import type { CapKind } from "./types";

/**
 * "Bu noto‘g‘ri" on a reason: stored as an `explanation_flagged` analytics event (part, cap kind, band, attempt) that the
 * Tahlil page reads. In demo mode `track` sends nothing, so the student only sees the thank-you.
 */
export function WrongFlag({ part, kind, band, attemptId = null }: { part: string; kind: CapKind; band: number; attemptId?: string | null }) {
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <p className="text-caption text-fg-muted" role="status" data-testid="reason-flag-thanks">
        {EXPLAIN_COPY.wrongThanks}
      </p>
    );
  }
  return (
    <button
      type="button"
      data-testid="reason-flag"
      className={cx("min-h-11 text-caption text-fg-muted underline underline-offset-2", styles.FOCUS_RING)}
      onClick={() => {
        track("explanation_flagged", { attemptId, properties: { part, kind, band } });
        setSent(true);
      }}
    >
      {EXPLAIN_COPY.wrongLink}
    </button>
  );
}
