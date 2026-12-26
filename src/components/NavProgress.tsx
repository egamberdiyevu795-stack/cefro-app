"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Approved by Umid 26 Dec. */
const OFFLINE_TEXT = "Internet yo‘q. Ulanishni tekshirib, qayta bosing.";

/**
 * Every tap on a link is answered at once: the link dims, and a thin blue bar at the top of the screen starts and ends when that
 * page has arrived. The pages are built on the server, so on a slow connection a tap can take many seconds. (Until 26 Dec the bar
 * never showed: the listener ran after Next.js's own, which had already marked the tap as handled. It now listens first.)
 *
 * With no internet the tap is stopped and a short line says why: following it would replace CEFRO with the browser's own error
 * page. It changes nothing else about how pages load; without scripts it simply never appears.
 */
export function NavProgress() {
  const pathname = usePathname();
  const [pending, setPending] = useState(false);
  const [offline, setOffline] = useState(false);
  const tapped = useRef<HTMLElement | null>(null);

  const settle = () => {
    tapped.current?.removeAttribute("data-pending");
    tapped.current = null;
    setPending(false);
  };

  // The new page arrived.
  useEffect(() => {
    const timer = window.setTimeout(settle, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || (anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download") || anchor.getAttribute("aria-disabled") === "true") return;
      const url = new URL(anchor.href, window.location.href);
      // Another site, or the same page (a filter changes only the query): nothing to wait for.
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      if (navigator.onLine === false) {
        event.preventDefault();
        event.stopPropagation();
        setOffline(true);
        return;
      }
      setOffline(false);
      tapped.current?.removeAttribute("data-pending");
      tapped.current = anchor;
      anchor.setAttribute("data-pending", "");
      setPending(true);
    };
    const onOnline = () => setOffline(false);
    document.addEventListener("click", onClick, true);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  // Never leave the bar up for good (a link that opened a download, say).
  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(settle, 30_000);
    return () => window.clearTimeout(timer);
  }, [pending]);

  // A page asked for with no internet at all (a reload, the home-screen icon) gets our own short page (public/offline.html).
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!offline) return;
    const timer = window.setTimeout(() => setOffline(false), 5000);
    return () => window.clearTimeout(timer);
  }, [offline]);

  return (
    <>
      {pending && (
        <div aria-hidden="true" data-testid="nav-progress" className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px]">
          <div className="nav-progress-bar h-full bg-accent" />
        </div>
      )}
      {offline && (
        <div role="status" data-testid="offline-note" className="fixed inset-x-4 bottom-24 z-[70] mx-auto w-fit max-w-[92%] rounded-tile bg-fg px-4 py-3 font-ui text-body text-page shadow-card">
          {OFFLINE_TEXT}
        </div>
      )}
    </>
  );
}
