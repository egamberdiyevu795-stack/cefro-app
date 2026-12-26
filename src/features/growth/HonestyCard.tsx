"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Card, Icon, cx, styles } from "@/components/ds";
import { GROWTH_COPY } from "@/content/copy/growth";
import { inviteUrl } from "@/domain/growth/invites";
import { IN_PROGRESS_STATUSES, type AttemptView } from "@/domain/speaking/attempt";
import { useAttemptPolling } from "@/features/speaking-practice/hooks/useAttemptPolling";
import { growthEvent } from "./events";
import { markClosed, timesClosed } from "./Popup";
import { ShareInviteButton } from "./ShareInviteButton";
import { WhyFree } from "./WhyFree";

const POPUP_ID = "honesty";

/**
 * The honesty card after a student's FIRST scored result (Umid, 8 Dec): "CEFRO hozir bepul…", a button that copies their invite
 * link, and "Nega bepul?" which opens the full text in the same card. The server decides the attempt is the account's first
 * one; this waits until it is actually scored, reports `first_scored_answer` once, then shows, unless
 * the student closed it before (it never comes back).
 *
 * 26 Dec: a card under the result, not a pop-up. It used to cover the first score four seconds after it appeared, while the
 * student was still reading it; now they meet it once they have read the page.
 */
export function HonestyCard({ attemptId, initialStatus, code, inviteEvery }: { attemptId: string; initialStatus: AttemptView["status"]; code: string; inviteEvery: number }) {
  const [status, setStatus] = useState(initialStatus);
  useAttemptPolling(IN_PROGRESS_STATUSES.includes(initialStatus) ? attemptId : null, (settled) => setStatus(settled.status));
  const scored = status === "completed";
  const reported = useRef(false);
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState(false);
  useEffect(() => {
    if (!scored || reported.current) return;
    reported.current = true;
    growthEvent("first_scored_answer", { attemptId });
  }, [scored, attemptId]);
  useEffect(() => {
    if (!scored) return;
    // Whether it was closed before is kept in this browser, so it is read after the page has arrived.
    const timer = window.setTimeout(() => setOpen(timesClosed(POPUP_ID) === 0), 0);
    return () => window.clearTimeout(timer);
  }, [scored]);
  const close = useCallback(() => {
    markClosed(POPUP_ID);
    setOpen(false);
  }, []);
  const t = GROWTH_COPY;
  if (!open) return null;

  return (
    <Card aria-label={t.honestyTitle} className="relative" data-testid="honesty-card">
      <button
        type="button"
        aria-label="Yopish"
        onClick={close}
        className={cx("absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-full text-fg-muted hover:bg-well hover:text-fg", styles.FOCUS_RING)}
        data-testid="popup-honesty-close"
      >
        <Icon name="cross" size={20} />
      </button>
      <div className="pr-10">
        {why ? (
          <WhyFree inviteEvery={inviteEvery} />
        ) : (
          <p className="text-body text-fg">{t.honestyBody}</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ShareInviteButton url={typeof window === "undefined" ? "" : inviteUrl(window.location.origin, code)} where="honesty_card" testId="honesty-copy" />
          {!why && (
            <button
              type="button"
              onClick={() => setWhy(true)}
              className={cx("inline-flex min-h-11 items-center text-body font-medium text-fg underline underline-offset-4", styles.FOCUS_RING)}
              data-testid="honesty-link"
            >
              {t.honestyLink}
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}
