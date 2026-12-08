"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "@/components/ds";

/*
 * The growth pop-ups (Umid, 8 Dec): at most ONE per visit, never inside a lesson (they are only placed on result pages and the
 * dashboard), always closable (✕, a tap outside, Escape), and never shown again once closed (the feedback one may return once).
 * The browser keeps the memory: sessionStorage for "one per visit", localStorage for "closed". Storage can be missing or throw
 * (private mode): then the pop-up still works, it just may show again.
 */

const VISIT_KEY = "cefro.popup.shownThisVisit";

function read(storage: "local" | "session", key: string): string | null {
  try {
    return (storage === "local" ? window.localStorage : window.sessionStorage).getItem(key);
  } catch {
    return null;
  }
}

function write(storage: "local" | "session", key: string, value: string): void {
  try {
    (storage === "local" ? window.localStorage : window.sessionStorage).setItem(key, value);
  } catch {
    // Nothing to do: the pop-up may come back next time.
  }
}

/** How many times this pop-up was closed in this browser. */
export function timesClosed(id: string): number {
  return Number(read("local", `cefro.popup.closed.${id}`) ?? "0") || 0;
}

/**
 * May this pop-up open now? `maxCloses` is how many closes it survives: 1 = never again after the first close, 2 = it returns
 * once. Another pop-up already shown in this visit blocks it, unless that one was this same pop-up.
 */
/** Pop-ups wait this long after the page shows, so the student reads the result first. */
export const POPUP_DELAY_MS = 4000;

export function mayOpen(id: string, maxCloses = 1): boolean {
  if (timesClosed(id) >= maxCloses) return false;
  const shown = read("session", VISIT_KEY);
  return shown === null || shown === id;
}

export function markShown(id: string): void {
  write("session", VISIT_KEY, id);
}

export function markClosed(id: string): void {
  write("local", `cefro.popup.closed.${id}`, String(timesClosed(id) + 1));
}

export function Popup({ id, label, onClose, children }: { id: string; label: string; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-fg/30 sm:items-center"
      data-testid={`popup-${id}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={label} className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-y-auto rounded-t-2xl bg-card p-4 pt-3 shadow-card sm:rounded-2xl">
        <div className="flex justify-end">
          <button
            ref={closeRef}
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="inline-flex size-11 items-center justify-center rounded-full text-fg-muted hover:bg-well hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            data-testid={`popup-${id}-close`}
          >
            <Icon name="cross" size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
