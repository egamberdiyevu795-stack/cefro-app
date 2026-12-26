"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PillAction } from "@/components/ds";
import { GUARD_KEY, isGuardEntry, openInPlace } from "./nav-trail";

/** DRAFT (Claude, 26 Dec), waiting for Umid's text. */
const COPY = {
  title: "Yozuvni to‘xtatib chiqasizmi?",
  text: "Chiqsangiz, bu javobingiz saqlanmaydi.",
  stay: "Davom etish",
  leave: "Chiqish",
  leaving: "Yuklanmoqda…",
};

/**
 * Asks before an answer that is being recorded, or is not sent yet, is lost. The browser's own warning covers only a reload
 * or a closed tab; a tap on back, on a bottom tab or on the phone's back button used to leave at once, and the answer was gone
 * (26 Dec). Recording goes on behind the question. Put it on the page only while there is something to lose.
 */
export function LeaveGuard() {
  const router = useRouter();
  const [to, setTo] = useState<{ href: string } | "back" | null>(null);
  const leaving = useRef(false);

  useEffect(() => {
    // One entry of our own on top of the page's: the phone's back button takes that one first, and we can ask.
    const push = () => {
      try {
        window.history.pushState({ ...((window.history.state as object | null) ?? {}), [GUARD_KEY]: true }, "");
      } catch {
        // History refused (Safari's limit): links are still guarded.
      }
    };
    if (!isGuardEntry()) push();
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!leaving.current) event.preventDefault();
    };
    const onPop = () => {
      if (leaving.current || isGuardEntry()) return;
      push();
      setTo("back");
    };
    const onClick = (event: MouseEvent) => {
      if (leaving.current || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || (url.pathname === window.location.pathname && url.search === window.location.search)) return;
      event.preventDefault();
      event.stopPropagation();
      setTo({ href: `${url.pathname}${url.search}${url.hash}` });
    };
    window.addEventListener("beforeunload", onUnload);
    window.addEventListener("popstate", onPop);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  if (!to) return null;
  return (
    <LeaveDialog
      {...COPY}
      onStay={() => setTo(null)}
      onLeave={() => {
        leaving.current = true;
        if (to === "back") window.history.go(-2);
        else openInPlace(router, to.href);
      }}
    />
  );
}

/** "Leave?": staying is the black button. Also the lesson's own ✕. Escape or a tap outside stays. */
export function LeaveDialog({ title, text, stay, leave, leaving: busy, onStay, onLeave }: { title: string; text: string; stay: string; leave: string; leaving: string; onStay: () => void; onLeave: () => void }) {
  const stayRef = useRef<HTMLButtonElement>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => stayRef.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onStay();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onStay]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-fg/30 p-0 sm:items-center sm:p-4" data-testid="exit-dialog" onClick={onStay}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="exit-title"
        aria-describedby="exit-text"
        className="w-full max-w-xl rounded-t-2xl bg-card px-4 pb-5 pt-5 shadow-card sm:max-w-sm sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="exit-title" className="text-title font-semibold text-fg">
          {title}
        </h2>
        <p id="exit-text" className="mt-1 text-body text-fg-muted">
          {text}
        </p>
        <div className="mt-4 space-y-2">
          <button
            ref={stayRef}
            type="button"
            onClick={onStay}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-primary px-6 text-body font-medium text-on-primary transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            data-testid="exit-stay"
          >
            {stay}
          </button>
          <PillAction
            size="lg"
            variant="quiet"
            className="w-full"
            disabled={leaving}
            testId="exit-leave"
            onClick={() => {
              setLeaving(true);
              onLeave();
            }}
          >
            {leaving ? busy : leave}
          </PillAction>
        </div>
      </div>
    </div>
  );
}
