"use client";

import { useRef } from "react";
import { Card, CardHeader, ProgressBar, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { FIELD } from "@/features/account/fields";
import { GROWTH_COPY } from "@/content/copy/growth";
import { inviteUrl } from "@/domain/growth/invites";
import { growthEvent } from "./events";
import { useCopy, useOrigin } from "./useCopy";

export interface InviteCardData {
  code: string;
  every: number;
  signedUp: number;
  scored: number;
  towardNext: number;
  rewardsEarned: number;
}

/**
 * The student's personal invite: their ?ref= link with a copy button, and the "N/5 do’st" counter (friends who signed up AND
 * had a first answer scored, toward the next full mock). The mock itself is given automatically by the server.
 */
export function InviteCard({ invite, where, className }: { invite: InviteCardData; where: "profile" | "dashboard"; className?: string }) {
  const ready = useHydrated();
  const input = useRef<HTMLInputElement>(null);
  const { state, copy } = useCopy(input);
  const origin = useOrigin();
  const url = origin ? inviteUrl(origin, invite.code) : "";
  const copy_ = GROWTH_COPY;

  return (
    <Card aria-labelledby={`invite-title-${where}`} className={className} data-testid="invite-card">
      <CardHeader id={`invite-title-${where}`} title={copy_.inviteTitle} action={<span className="rounded-full bg-well px-3 py-1 text-label font-semibold tabular-nums text-fg" data-testid="invite-counter">{copy_.inviteCounter(invite.towardNext, invite.every)}</span>} />
      <p className="text-body text-fg">{copy_.inviteRule(invite.every)}</p>
      <ProgressBar value={invite.towardNext / invite.every} label={copy_.inviteCounter(invite.towardNext, invite.every)} className="my-3" />
      {(invite.signedUp > 0 || invite.rewardsEarned > 0) && (
        <p className="mb-3 text-label text-fg-muted" data-testid="invite-stats">
          {copy_.inviteSignedUp(invite.signedUp, invite.scored)}
          {invite.rewardsEarned > 0 && ` ${copy_.inviteEarned(invite.rewardsEarned)}`}
        </p>
      )}
      <label className="sr-only" htmlFor={`invite-url-${where}`}>
        {copy_.inviteLinkLabel}
      </label>
      <div className="flex flex-wrap gap-2">
        <input id={`invite-url-${where}`} ref={input} readOnly value={url} onFocus={(e) => e.currentTarget.select()} className={cx(FIELD, "min-w-0 max-w-none flex-1 font-mono text-caption")} data-testid="invite-url" />
        <button
          type="button"
          disabled={!ready || !url}
          onClick={async () => {
            const ok = await copy(url);
            growthEvent("invite_copied", { where, copied: ok });
          }}
          className={cx(styles.PILL_QUIET, "disabled:opacity-60")}
          data-testid="invite-copy"
        >
          {state === "copied" ? copy_.inviteCopied : copy_.inviteCopy}
        </button>
      </div>
      {state === "byHand" && (
        <p role="status" className="mt-1 text-caption text-fg-muted">
          {copy_.inviteCopyByHand}
        </p>
      )}
    </Card>
  );
}
