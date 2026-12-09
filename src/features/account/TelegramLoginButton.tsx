"use client";

import { useEffect, useRef } from "react";
import { TELEGRAM_STATE_KEY, telegramCallbackUrl } from "./telegram-callback";

/**
 * The official Telegram Login Widget (https://core.telegram.org/widgets/login): Telegram's own button in an iframe.
 * `request-access="write"` asks the student to let @Cefrobot message them. Shown only while TELEGRAM_LOGIN is on (the page
 * passes `bot`).
 *
 * Redirect mode (`data-auth-url`), not `data-onauth`: the widget turns a `data-onauth` string into a function with eval, which
 * our Content Security Policy blocks, so the button never appeared (9 Dec live check). After the student confirms, the widget
 * opens /telegram/callback with the signed data; that page posts it to /api/auth/sign-in/telegram and goes on to `next`.
 * A random `state`, kept in this browser's localStorage, rides along: the callback page refuses data that did not start
 * from this browser's button (a link someone else made cannot link THEIR Telegram to a signed-in student's account).
 */
export function TelegramLoginButton({ bot, next }: { bot: string; next: string }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const state = crypto.randomUUID();
    try {
      window.localStorage.setItem(TELEGRAM_STATE_KEY, state);
    } catch {
      // Storage blocked: the callback page will say the sign-in failed and offer to try again.
    }
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", bot);
    script.setAttribute("data-size", "large");
    script.setAttribute("data-radius", "999");
    script.setAttribute("data-request-access", "write");
    script.setAttribute("data-userpic", "false");
    script.setAttribute("data-auth-url", telegramCallbackUrl(window.location.origin, next, state));
    el.appendChild(script);
    return () => el.replaceChildren();
  }, [bot, next]);

  return (
    <div className="space-y-3" data-testid="telegram-login">
      <div ref={box} className="flex min-h-11 justify-center" />
    </div>
  );
}
