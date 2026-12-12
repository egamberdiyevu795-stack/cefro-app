"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { GROWTH_COPY } from "@/content/copy/growth";
import { OFFER_COPY } from "@/content/copy/offer";
import { growthEvent } from "./events";
import { useCopy } from "./useCopy";

type Where = "profile" | "dashboard" | "honesty_card" | "lesson_finish";

/** The phone's share menu is there (Android Chrome, iPhone Safari): Telegram is one tap from it. Desktop browsers mostly have none. */
function canShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

/**
 * "Do‘stga yuborish" (owner, 12 Dec): one tap opens the phone's share menu with the message and the invite link, so the student
 * picks a Telegram friend there, instead of copy → open Telegram → choose → paste. Where the browser has no share menu
 * (most desktops), the same button copies the link, as before. Both are counted as `invite_copied` (property `method`), so the
 * PostHog funnel and the admin numbers keep one event.
 */
export function ShareInviteButton({
  url,
  where,
  className,
  inputRef,
  testId,
}: {
  url: string;
  where: Where;
  className?: string;
  /** The visible link field, selected when the clipboard refuses, so it can be copied by hand. */
  inputRef?: RefObject<HTMLInputElement | null>;
  /** Kept from the copy buttons this replaced, so the browser tests still find them. */
  testId?: string;
}) {
  const ready = useHydrated();
  const { state: copyState, copy } = useCopy(inputRef);
  const [shared, setShared] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Read after hydration only: the server has no navigator, and the label must not change under the student's finger.
  const share = ready && canShare();

  const onClick = async () => {
    if (!url) return;
    if (canShare()) {
      try {
        await navigator.share({ title: OFFER_COPY.shareTitle, text: OFFER_COPY.shareText, url });
        growthEvent("invite_copied", { where, copied: true, method: "share" });
        setShared(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setShared(false), 2500);
      } catch (error) {
        // The student closed the menu (AbortError): nothing was sent. Any other failure: fall back to copying.
        if ((error as { name?: string })?.name === "AbortError") {
          growthEvent("invite_copied", { where, copied: false, method: "share_cancelled" });
          return;
        }
        const ok = await copy(url);
        growthEvent("invite_copied", { where, copied: ok, method: "copy" });
      }
      return;
    }
    const ok = await copy(url);
    growthEvent("invite_copied", { where, copied: ok, method: "copy" });
  };

  const label = shared ? OFFER_COPY.shareSent : copyState === "copied" ? GROWTH_COPY.inviteCopied : share ? OFFER_COPY.shareButton : GROWTH_COPY.inviteCopy;
  return (
    <>
      <button
        type="button"
        disabled={!ready || !url}
        onClick={onClick}
        className={cx(styles.PILL_QUIET, "disabled:opacity-60", className)}
        data-testid={testId ?? `invite-share-${where}`}
        data-method={share ? "share" : "copy"}
      >
        {label}
      </button>
      {copyState === "byHand" && (
        <p role="status" className="basis-full text-caption text-fg-muted">
          {GROWTH_COPY.inviteCopyByHand}
        </p>
      )}
    </>
  );
}
