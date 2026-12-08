"use client";

import { useId, useState } from "react";
import { Card, CardHeader, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { GROWTH_COPY } from "@/content/copy/growth";
import { COMMENT_MAX, type FeedbackKind } from "@/domain/growth/feedback";
import { FIELD_LABEL } from "@/features/account/fields";
import { growthEvent } from "./events";

const SCORES = Array.from({ length: 11 }, (_, i) => i);

/**
 * One question, 0 to 10, and an optional comment. Shown once after the Part 2 lessons and once after a full mock result (the page
 * hides it when this account already answered). The answer goes to /api/feedback; the account comes from the session.
 */
export function FeedbackCard({ kind, className }: { kind: FeedbackKind; className?: string }) {
  const ready = useHydrated();
  const id = useId();
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = GROWTH_COPY;
  const question = kind === "part2_lessons" ? t.feedbackPart2Question : t.feedbackMockQuestion;

  async function send() {
    if (busy) return;
    if (rating === null) return setError(t.feedbackPickScore);
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ kind, rating, comment: comment.trim() || undefined }),
      });
      if (!response.ok) return setError(t.feedbackError);
      growthEvent("feedback_sent", { kind, rating, hasComment: comment.trim() !== "" });
      setDone(true);
    } catch {
      setError(t.feedbackError);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Card className={className} data-testid="feedback-card" data-kind={kind} data-done="true">
        <p role="status" className="text-body text-fg" data-testid="feedback-thanks">
          {t.feedbackThanks}
        </p>
      </Card>
    );
  }

  return (
    <Card aria-labelledby={`${id}-q`} className={className} data-testid="feedback-card" data-kind={kind}>
      <CardHeader id={`${id}-q`} title={question} />
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <fieldset>
          <legend className="sr-only">{question}</legend>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={question}>
            {SCORES.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={t.feedbackScoreLabel(n)}
                disabled={!ready || busy}
                onClick={() => {
                  setRating(n);
                  setError(null);
                }}
                className={cx(
                  "inline-flex size-10 items-center justify-center rounded-full text-body font-medium tabular-nums",
                  rating === n ? "bg-primary text-on-primary" : "bg-well text-fg hover:bg-line",
                  styles.FOCUS_RING,
                )}
                data-testid={`score-${n}`}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="mt-2 flex justify-between text-caption text-fg-muted">
            <span>{t.feedbackScale.low}</span>
            <span>{t.feedbackScale.high}</span>
          </p>
        </fieldset>
        <label className="mt-4 grid gap-1">
          <span className={FIELD_LABEL}>{t.feedbackComment}</span>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={COMMENT_MAX}
            rows={3}
            placeholder={t.feedbackCommentHint}
            disabled={!ready || busy}
            className={cx("w-full rounded-2xl border border-fg-subtle bg-card px-4 py-2 text-body text-fg", styles.FOCUS_RING)}
            data-testid="feedback-comment"
            data-ph-block
          />
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!ready || busy} className={cx(styles.PILL_QUIET, "disabled:opacity-60")} data-testid="feedback-send">
            {busy ? t.feedbackSending : t.feedbackSend}
          </button>
          {error && (
            <p role="alert" className="text-label text-danger">
              {error}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
