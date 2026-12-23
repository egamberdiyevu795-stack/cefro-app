"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cx, styles } from "@/components/ds";
import { LogoMark } from "@/components/ds/LogoLockup";
import { ADMIN_COPY } from "@/content/copy/admin";
import { VoiceStage } from "./VoiceStage";

/** Not on the voice screen itself, and never on a class's shared exam laptop. */
const NOT_HERE = /^\/admin\/voice\/?$|^\/teacher\/classes\/[^/]+\/exam\//;

/**
 * Cefro on every page, for the owner only (23 Dec): a round button that opens the voice over the page, which stays visible
 * and usable behind it. Lives in the root layout, so the talk goes on when he moves to another page.
 */
export default function VoiceDock() {
  const path = usePathname();
  const [owner, setOwner] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let here = true;
    void fetch("/api/admin/voice", { cache: "no-store", credentials: "same-origin" })
      .then((response) => here && setOwner(response.ok))
      .catch(() => undefined);
    return () => {
      here = false;
    };
  }, [path]); // asked again on each page: after signing out the button goes
  if (!owner || NOT_HERE.test(path)) return null;
  if (open) return <VoiceStage onClose={() => setOpen(false)} />;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label={ADMIN_COPY.voice.openButton}
      data-testid="voice-dock"
      className={cx("fixed bottom-28 right-4 z-[60] inline-flex size-14 items-center justify-center rounded-full bg-card text-fg shadow-[0_6px_24px_-4px_rgb(21_21_23/0.35)] transition active:scale-95 md:bottom-8 md:right-8", styles.FOCUS_RING)}
    >
      <LogoMark className="size-8" />
    </button>
  );
}
