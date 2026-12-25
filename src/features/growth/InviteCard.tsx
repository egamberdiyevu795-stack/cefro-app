"use client";

import { useRef } from "react";
import { Card, CardHeader, ProgressBar, cx } from "@/components/ds";
import { FIELD } from "@/features/account/fields";
import { GROWTH_COPY } from "@/content/copy/growth";
import { inviteUrl } from "@/domain/growth/invites";
import { ShareInviteButton } from "./ShareInviteButton";
import { useOrigin } from "./useCopy";

export interface InviteCardData {
  code: string;
  every: number;
  signedUp: number;
  scored: number;
  towardNext: number;
  rewardsEarned: number;
}

/**
 * The student's personal invite: their ?ref= link with a share button (copy where the browser has no share menu), and the "N/5 do’st" counter (friends who signed up AND
 * had a first answer scored, toward the next full mock). The mock itself is given automatically by the server.
 */
export function InviteCard({ invite, where, className }: { invite: InviteCardData; where: "profile" | "dashboard"; className?: string }) {
  return (
    <Card aria-labelledby={`invite-title-${where}`} className={className} data-testid="invite-card">
      <CardHeader id={`invite-title-${where}`} title={GROWTH_COPY.inviteTitle} action={<InviteCounter invite={invite} className="rounded-full bg-well px-3 py-1 text-label font-semibold text-fg" />} />
      <InviteBody invite={invite} where={where} />
    </Card>
  );
}

/** "0/5 do’st": friends who signed up and had a first answer scored, toward the next full mock. */
export function InviteCounter({ invite, className }: { invite: InviteCardData; className?: string }) {
  return (
    <span className={cx("tabular-nums", className)} data-testid="invite-counter">
      {GROWTH_COPY.inviteCounter(invite.towardNext, invite.every)}
    </span>
  );
}

/** The rule, the progress and the link itself: inside the card on Home, inside the invite line on the Account page. */
export function InviteBody({ invite, where }: { invite: InviteCardData; where: "profile" | "dashboard" }) {
  const input = useRef<HTMLInputElement>(null);
  const origin = useOrigin();
  const url = origin ? inviteUrl(origin, invite.code) : "";
  const copy_ = GROWTH_COPY;

  return (
    <div>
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
        <ShareInviteButton url={url} where={where} inputRef={input} testId="invite-copy" />
      </div>
    </div>
  );
}
