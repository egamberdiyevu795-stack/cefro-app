"use client";

import { useEffect, useState } from "react";
import { Notice, PillButton } from "@/components/ds";
import { telegramSignedIn } from "@/features/growth/events";
import { TELEGRAM_STATE_KEY, readTelegramCallback } from "./telegram-callback";

const FAILED = "Telegram orqali kirib bo’lmadi. Qayta urinib ko’ring.";
const OFFLINE = "CEFRO’ga ulanib bo’lmadi. Internetni tekshirib, qayta urinib ko’ring.";

/** Signs in with the Telegram data in this page's address (see telegram-callback.ts), then replaces the page with `next`. */
export function TelegramCallback() {
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState("/telegram");

  useEffect(() => {
    const run = async () => {
      let stored: string | null = null;
      try {
        stored = window.localStorage.getItem(TELEGRAM_STATE_KEY);
        window.localStorage.removeItem(TELEGRAM_STATE_KEY); // one use
      } catch {
        stored = null;
      }
      const callback = readTelegramCallback(window.location.search, stored);
      const fail = (message: string) => {
        setRetry(`/telegram?next=${encodeURIComponent(callback.next)}`);
        setError(message);
      };
      if (!callback.ok) return fail(FAILED);
      try {
        const response = await fetch("/api/auth/sign-in/telegram", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(callback.login),
          credentials: "same-origin",
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { message?: string; error?: { message?: string } } | null;
          return fail(body?.error?.message ?? body?.message ?? FAILED);
        }
        await telegramSignedIn(await response.json().catch(() => null));
        window.location.replace(callback.next); // the login data leaves the address bar and the history
      } catch {
        fail(OFFLINE);
      }
    };
    void run();
  }, []);

  if (!error) return <p className="text-body text-fg-muted" aria-live="polite">Bir lahza…</p>;
  return (
    <div className="space-y-4">
      <Notice tone="alert">{error}</Notice>
      <PillButton href={retry} size="lg" className="w-full">
        Qayta urinish
      </PillButton>
    </div>
  );
}
