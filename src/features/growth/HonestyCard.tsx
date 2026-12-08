"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { GROWTH_COPY } from "@/content/copy/growth";
import { inviteUrl } from "@/domain/growth/invites";
import { IN_PROGRESS_STATUSES, type AttemptView } from "@/domain/speaking/attempt";
import { useAttemptPolling } from "@/features/speaking-practice/hooks/useAttemptPolling";
import { growthEvent } from "./events";
import { Popup, markClosed, markShown, mayOpen, POPUP_DELAY_MS } from "./Popup";
import { useCopy } from "./useCopy";
import { WhyFree } from "./WhyFree";

const POPUP_ID = "honesty";

/**
 * The honesty pop-up after a student's FIRST scored result (Umid, 8 Dec): "CEFRO hozir bepul…", a button that copies their invite
 * link, and "Nega bepul?" which opens the full text inside the same pop-up. The server decides the attempt is the account's first
 * one; this waits until it is actually scored, reports `first_scored_answer` once, then opens, unless another pop-up was shown
 * this visit or the student closed this one before (it never comes back).
 */
export function HonestyCard({ attemptId, initialStatus, code, inviteEvery }: { attemptId: string; initialStatus: AttemptView["status"]; code: string; inviteEvery: number }) {
  const ready = useHydrated();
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
    if (!scored || !mayOpen(POPUP_ID)) return;
    // A few seconds after the score shows: the student sees their result first, then the ask.
    const timer = window.setTimeout(() => {
      markShown(POPUP_ID);
      setOpen(true);
    }, POPUP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [scored]);
  const close = useCallback(() => {
    markClosed(POPUP_ID);
    setOpen(false);
  }, []);
  const { state, copy } = useCopy();
  const t = GROWTH_COPY;
  if (!open) return null;

  return (
    <Popup id={POPUP_ID} label={t.honestyTitle} onClose={close}>
      <div data-testid="honesty-card">
        {why ? (
          <WhyFree inviteEvery={inviteEvery} />
        ) : (
          <p className="text-body text-fg">{t.honestyBody}</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!ready}
            onClick={async () => {
              const ok = await copy(inviteUrl(window.location.origin, code));
              growthEvent("invite_copied", { where: "honesty_card", copied: ok });
            }}
            className={cx(styles.PILL_QUIET, "disabled:opacity-60")}
            data-testid="honesty-copy"
          >
            {state === "copied" ? t.inviteCopied : t.honestyCopy}
          </button>
          {!why && (
            <button
              type="button"
              onClick={() => setWhy(true)}
              className={cx("inline-flex min-h-9 items-center text-body font-medium text-fg underline underline-offset-4", styles.FOCUS_RING)}
              data-testid="honesty-link"
            >
              {t.honestyLink}
            </button>
          )}
        </div>
      </div>
    </Popup>
  );
}
