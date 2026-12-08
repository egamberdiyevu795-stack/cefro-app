"use client";

import { useEffect, useRef, useState } from "react";
import { Notice } from "@/components/ds";

/**
 * The official Telegram Login Widget (https://core.telegram.org/widgets/login): Telegram's own button in an iframe. The
 * student confirms in Telegram, the widget hands back signed data, we post it to /api/auth/sign-in/telegram (verified on the
 * server with the bot token) and reload to `next`. `request-access="write"` asks the student to let @Cefrobot message them.
 * Shown only while TELEGRAM_LOGIN is on (the page passes `bot`).
 */
type TelegramUser = Record<string, string | number>;

declare global {
  interface Window {
    onCefroTelegramAuth?: (user: TelegramUser) => void;
  }
}

export function TelegramLoginButton({ bot, next }: { bot: string; next: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const signIn = async (user: TelegramUser) => {
      setBusy(true);
      setError(null);
      try {
        const response = await fetch("/api/auth/sign-in/telegram", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(user), credentials: "same-origin" });
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { message?: string } | null;
          setError(body?.message ?? "Telegram orqali kirib bo’lmadi. Qayta urinib ko’ring.");
          return;
        }
        window.location.href = next;
      } catch {
        setError("CEFRO’ga ulanib bo’lmadi. Internetni tekshirib, qayta urinib ko’ring.");
      } finally {
        setBusy(false);
      }
    };
    window.onCefroTelegramAuth = (user) => void signIn(user);
    const el = box.current;
    if (!el) return;
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", bot);
    script.setAttribute("data-size", "large");
    script.setAttribute("data-radius", "999");
    script.setAttribute("data-request-access", "write");
    script.setAttribute("data-userpic", "false");
    script.setAttribute("data-onauth", "onCefroTelegramAuth(user)");
    el.appendChild(script);
    return () => {
      el.replaceChildren();
      delete window.onCefroTelegramAuth;
    };
  }, [bot, next]);

  return (
    <div className="space-y-3" data-testid="telegram-login">
      <div ref={box} className="flex min-h-11 justify-center" aria-busy={busy} />
      {error && <Notice tone="alert">{error}</Notice>}
    </div>
  );
}
