"use client";

import { useState } from "react";
import { cx } from "@/components/ds";
import type { Sentence } from "@/domain/part2/answer";

/**
 * The answer text. Shape tells the kinds apart, not new colours:
 *  - topic slots = brand-soft chip with brand text
 *  - the student's own details = dashed outline box (plain text once filled)
 *  - score lines = existing success-soft background; tapping one shows its one-line reason
 *  - sentences that answer a card question = brand text with a thin brand bar and a Q1 / Q2 badge
 */
export function AnswerText({
  sentences,
  badges = true,
  highlightQ = null,
}: {
  sentences: readonly Sentence[];
  /** Round 1 and the full answer show the Q badges; rounds 2–3 do not. */
  badges?: boolean;
  /** A tapped pinned question: its sentences stand out. */
  highlightQ?: 1 | 2 | 3 | null;
}) {
  const [reason, setReason] = useState<string | null>(null);
  return (
    <div className="space-y-2 text-body text-fg" data-testid="answer-text">
      {sentences.map((s) => {
        const isQ = s.q !== undefined;
        const dim = highlightQ !== null && s.q !== highlightQ;
        return (
          <p
            key={s.id}
            className={cx(
              "leading-6",
              isQ && "border-l-2 border-brand pl-2.5 text-brand",
              dim && "opacity-40",
              highlightQ !== null && s.q === highlightQ && "bg-brand-soft rounded-tile",
            )}
          >
            {isQ && badges && <span className="mr-1.5 rounded-full bg-brand-soft px-1.5 py-0.5 text-caption font-semibold text-brand">Q{s.q}</span>}
            {s.segments.map((g, i) => {
              if (g.kind === "slot") return <span key={i} className="rounded-tile bg-brand-soft px-0.5 font-semibold text-brand">{g.text}</span>;
              if (g.kind === "detail")
                return g.filled ? (
                  <span key={i}>{g.text}</span>
                ) : (
                  <span key={i} className="rounded-tile border border-dashed border-fg-subtle px-1 text-fg-muted">{g.text}</span>
                );
              if (g.kind === "score")
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setReason((r) => (r === g.reason ? null : g.reason))}
                    className="rounded-tile bg-success-soft px-0.5 text-left text-fg focus-visible:outline-2 focus-visible:outline-accent"
                    aria-label={`${g.text}: score line. ${g.reason}`}
                  >
                    {g.text}
                  </button>
                );
              return <span key={i}>{g.text}</span>;
            })}
          </p>
        );
      })}
      {reason && (
        <p role="status" className="rounded-tile bg-success-soft p-2 text-label text-fg" data-testid="score-reason">
          Score line: {reason}
        </p>
      )}
    </div>
  );
}
