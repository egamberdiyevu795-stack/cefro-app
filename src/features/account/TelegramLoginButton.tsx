"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Notice, styles } from "@/components/ds";
import { cx } from "@/components/ds/cx";
import { COST_COPY } from "@/content/copy/uz";
import { telegramSignedIn } from "@/features/growth/events";

/**
 * "Telegram orqali kirish" through @Cefrobot (owner, 9 Dec: one tap opens the Telegram app, Start signs in; no phone number on
 * Telegram's web page). On load the page asks the server for a login request (server/telegram/bot-login.ts): the answer is a
 * t.me link, and an HttpOnly cookie ties the request to this browser. The button opens Telegram; the student presses Start; this
 * page asks every 2 seconds (and whenever the student comes back to it) whether that happened, then goes on to `next`.
 * Shown only while TELEGRAM_LOGIN is on (the page passes `bot`).
 */

/** DRAFT (Claude, 9 Dec), waiting for Umid's approval. */
export const BOT_LOGIN_COPY = {
  waiting: "Telegram’da «Start» tugmasini bosing, keyin shu sahifaga qayting.",
  /** DRAFT (Claude, 13 Dec): the button while its Telegram link is being prepared. */
  preparing: "Bir lahza…",
  /** DRAFT (Claude, 14 Dec): shown when the Telegram app did not open from the button. */
  notOpened: "Telegram ochilmadimi? Shu yerni bosing",
} as const;

/**
 * On phones the button opens the Telegram APP directly (tg://resolve), not the t.me web page (14 Dec, session replays: on
 * Android Chrome the t.me link opened a browser tab or nothing, and students gave up after 3–5 s or switched to email).
 * Desktop keeps the t.me link (no app protocol there to rely on).
 */
export function telegramAppUrl(webUrl: string): string | null {
  try {
    const url = new URL(webUrl);
    if (url.hostname !== "t.me") return null;
    const domain = url.pathname.replace(/^\/+|\/+$/g, "");
    if (!/^[A-Za-z0-9_]{3,64}$/.test(domain)) return null;
    const start = url.searchParams.get("start");
    return `tg://resolve?domain=${domain}${start ? `&start=${encodeURIComponent(start)}` : ""}`;
  } catch {
    return null;
  }
}

function isPhone(): boolean {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

const FAILED = "Telegram orqali kirib bo’lmadi. Qayta urinib ko’ring.";
const OFFLINE = "CEFRO’ga ulanib bo’lmadi. Internetni tekshirib, qayta urinib ko’ring.";

export function TelegramLoginButton({ next }: { bot: string; next: string }) {
  const [request, setRequest] = useState<{ id: string; url: string } | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notOpened, setNotOpened] = useState(false);
  const busy = useRef(false);

  const start = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/telegram-bot/start", { method: "POST", headers: { "content-type": "application/json" }, body: "{}", credentials: "same-origin" });
      if (!response.ok) return setError(FAILED);
      const body = (await response.json()) as { id: string; url: string; reused?: boolean };
      setRequest({ id: body.id, url: body.url });
      // This browser's request was still open (the page reloaded while the student was in Telegram): look at once whether
      // Start was pressed, and keep looking, so coming back finishes the sign-in without a second tap.
      if (body.reused) setWaiting(true);
    } catch {
      setError(OFFLINE);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => void start(), 0);
    return () => window.clearTimeout(id);
  }, [start]);

  const check = useCallback(async () => {
    if (!request || busy.current) return;
    busy.current = true;
    try {
      const response = await fetch("/api/auth/telegram-bot/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: request.id }), credentials: "same-origin" });
      if (response.status === 202) return;
      if (response.ok) {
        await telegramSignedIn(await response.json().catch(() => null));
        window.location.href = next;
        return;
      }
      const body = (await response.json().catch(() => null)) as { message?: string; error?: { message?: string } } | null;
      setWaiting(false);
      setError(body?.error?.message ?? body?.message ?? FAILED);
      setRequest(null);
      void start(); // a fresh request, so the button works again
    } catch {
      // Offline for a moment (the student is in Telegram): the next check tries again.
    } finally {
      busy.current = false;
    }
  }, [request, next, start]);

  useEffect(() => {
    if (!waiting) return;
    const first = window.setTimeout(() => void check(), 0); // look at once (a reload, or the student just came back)
    const timer = window.setInterval(() => void check(), 2000);
    const onBack = () => void check();
    window.addEventListener("focus", onBack);
    document.addEventListener("visibilitychange", onBack);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener("focus", onBack);
      document.removeEventListener("visibilitychange", onBack);
    };
  }, [waiting, check]);

  return (
    <div className="space-y-3" data-testid="telegram-login">
      <a
        href={request?.url ?? "#"}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!request}
        onClick={(event) => {
          if (!request) return event.preventDefault();
          setError(null);
          setWaiting(true);
          const app = isPhone() ? telegramAppUrl(request.url) : null;
          if (!app) return; // desktop: the t.me link in a new tab
          event.preventDefault();
          setNotOpened(false);
          window.location.href = app;
          // Still on this page after 2 s: the app did not open (not installed, or the browser blocked it). Offer the web link,
          // which needs a fresh tap (a browser opens a new tab only from a tap).
          window.setTimeout(() => {
            if (document.visibilityState === "visible") setNotOpened(true);
          }, 2000);
        }}
        className={cx(
          "inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#1d6fa5] px-6 text-body font-medium text-white transition-colors hover:bg-[#185d8a]",
          styles.FOCUS_RING,
          !request && "pointer-events-none opacity-60",
        )}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-current">
          <path d="M9.78 15.66 9.6 19.6c.38 0 .55-.17.75-.37l1.8-1.72 3.73 2.73c.68.38 1.17.18 1.35-.63l2.45-11.5c.24-1.02-.38-1.42-1.04-1.17L4.27 12.4c-.98.38-.97.93-.17 1.18l3.68 1.15 8.53-5.38c.4-.25.77-.11.47.15" />
        </svg>
        {/* Until the server answers (a few seconds on 3G) the button cannot open Telegram yet: it says so, instead of looking
            ready and doing nothing (owner, 13 Dec: students tapped it 5 times in 8 seconds). */}
        {request ? COST_COPY.telegramButton : BOT_LOGIN_COPY.preparing}
      </a>
      {waiting && !error && (
        <p className="text-label text-fg-muted" aria-live="polite">
          {BOT_LOGIN_COPY.waiting}
        </p>
      )}
      {notOpened && request && !error && (
        <a href={request.url} target="_blank" rel="noopener noreferrer" className="block text-center text-label font-semibold text-fg underline" data-testid="telegram-login-web">
          {BOT_LOGIN_COPY.notOpened}
        </a>
      )}
      {error && <Notice tone="alert">{error}</Notice>}
    </div>
  );
}
