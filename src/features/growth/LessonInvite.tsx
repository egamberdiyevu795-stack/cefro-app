"use client";

import { useEffect, useState } from "react";
import { OFFER_COPY } from "@/content/copy/offer";
import { inviteUrl } from "@/domain/growth/invites";
import { ShareInviteButton } from "./ShareInviteButton";

/**
 * The invite under a finished lesson (lessons 2, 4 and each part's last: lesson-invite.ts). One line, the rule, and the share
 * button: quiet, under the black "next lesson" button, so it never competes with going on. It asks the server for the
 * student's own code (GET /api/invites). Its place is kept while that loads, so nothing on the screen moves.
 */
export function LessonInvite() {
  const [invite, setInvite] = useState<{ code: string; every: number } | null>(null);
  useEffect(() => {
    let live = true;
    fetch("/api/invites", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { invite?: { code?: string; every?: number } } | null) => {
        if (live && body?.invite?.code && body.invite.every) setInvite({ code: body.invite.code, every: body.invite.every });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  // Its space is held from the first frame (invisible until the code arrives), so the finish screen never jumps when the
  // invite appears (layout shift, web vitals CLS; owner, 13 Dec). A visitor never gets here: the player shows it signed in only.
  if (!invite) {
    return (
      <div aria-hidden className="invisible">
        <LessonInviteTile code="" every={5} />
      </div>
    );
  }
  return <LessonInviteTile code={invite.code} every={invite.every} />;
}

/** The tile itself (also what the dev preview shows). */
export function LessonInviteTile({ code, every }: { code: string; every: number }) {
  return (
    <div className="rounded-tile bg-card px-4 py-3 text-left shadow-card" data-testid="lesson-invite">
      <p className="text-label font-semibold text-fg">{OFFER_COPY.lessonInviteTitle}</p>
      <p className="mt-0.5 text-caption text-fg-muted">{OFFER_COPY.lessonInviteRule(every)}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <ShareInviteButton url={typeof window === "undefined" ? "" : inviteUrl(window.location.origin, code)} where="lesson_finish" />
      </div>
    </div>
  );
}
