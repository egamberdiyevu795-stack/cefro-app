"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { GROWTH_COPY } from "@/content/copy/growth";
import { COMMENT_MAX, type QuestionKind } from "@/domain/growth/feedback";
import { FIELD_LABEL } from "@/features/account/fields";
import { growthEvent } from "./events";
import { Popup, markClosed, markShown, mayOpen, POPUP_DELAY_MS } from "./Popup";

const SCORES = Array.from({ length: 11 }, (_, i) => i);

/**
 * The feedback pop-up (Umid's approved question, 8 Dec): 0 to 10 and an optional comment. After the Part 2 lessons (dashboard) and
 * after a full mock result (the page hides it once this account answered). A pop-up: one per visit, closable, and after a close
 * it may return ONCE more. The answer goes to /api/feedback; the account comes from the session.
 */
export function FeedbackCard({ kind }: { kind: QuestionKind; className?: string }) {
  const popupId = `feedback-${kind}`;
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!mayOpen(popupId, 2)) return;
    const timer = window.setTimeout(() => {
      markShown(popupId);
      setOpen(true);
    }, POPUP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [popupId]);
  const close = useCallback(() => {
    markClosed(popupId);
    setOpen(false);
  }, [popupId]);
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

  if (!open) return null;

  if (done) {
    return (
      <Popup id={popupId} label={question} onClose={() => setOpen(false)}>
        <div data-testid="feedback-card" data-kind={kind} data-done="true">
          <p role="status" className="text-body text-fg" data-testid="feedback-thanks">
            {t.feedbackThanks}
          </p>
        </div>
      </Popup>
    );
  }

  return (
    <Popup id={popupId} label={question} onClose={close}>
    <div aria-labelledby={`${id}-q`} data-testid="feedback-card" data-kind={kind}>
      <h2 id={`${id}-q`} className="mb-4 text-title font-medium text-fg">{question}</h2>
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
            placeholder={t.feedbackCommentHint || undefined}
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
    </div>
    </Popup>
  );
}
