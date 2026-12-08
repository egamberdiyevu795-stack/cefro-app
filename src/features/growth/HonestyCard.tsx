"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Card, CardHeader, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { GROWTH_COPY } from "@/content/copy/growth";
import { inviteUrl } from "@/domain/growth/invites";
import { IN_PROGRESS_STATUSES, type AttemptView } from "@/domain/speaking/attempt";
import { useAttemptPolling } from "@/features/speaking-practice/hooks/useAttemptPolling";
import { growthEvent } from "./events";
import { useCopy } from "./useCopy";
import { NEGA_BEPUL_HREF } from "./links";

/**
 * Shown under a student's FIRST scored result: why the app is free, a button that copies their invite link, and a link to the
 * "Nega bepul?" page. The server decides the attempt is the account's first one; this waits until it is actually scored (it is
 * still being scored when the page opens), then appears and reports `first_scored_answer` once.
 */
export function HonestyCard({ attemptId, initialStatus, code, className }: { attemptId: string; initialStatus: AttemptView["status"]; code: string; className?: string }) {
  const ready = useHydrated();
  const [status, setStatus] = useState(initialStatus);
  useAttemptPolling(IN_PROGRESS_STATUSES.includes(initialStatus) ? attemptId : null, (settled) => setStatus(settled.status));
  const scored = status === "completed";
  const reported = useRef(false);
  useEffect(() => {
    if (!scored || reported.current) return;
    reported.current = true;
    growthEvent("first_scored_answer", { attemptId });
  }, [scored, attemptId]);
  const { state, copy } = useCopy();
  const copy_ = GROWTH_COPY;
  if (!scored) return null;

  return (
    <Card aria-labelledby="honesty-title" className={className} data-testid="honesty-card">
      <CardHeader id="honesty-title" title={copy_.honestyTitle} />
      <p className="text-body text-fg">{copy_.honestyBody}</p>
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
          {state === "copied" ? copy_.inviteCopied : copy_.honestyCopy}
        </button>
        <Link href={NEGA_BEPUL_HREF} className={cx("inline-flex min-h-9 items-center text-body font-medium text-fg underline underline-offset-4", styles.FOCUS_RING)} data-testid="honesty-link">
          {copy_.honestyLink}
        </Link>
      </div>
    </Card>
  );
}
