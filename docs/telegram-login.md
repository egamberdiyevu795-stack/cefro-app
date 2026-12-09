# Telegram orqali kirish (Telegram login)

Decided 8 Dec 2026. Free AI scoring (free mocks, free practice answers a day, free retries) goes only to accounts that signed in
with Telegram, so one person cannot collect free scorings with many emails. Telegram also lets @Cefrobot message the student
(the widget asks for that permission).

## How it works

- Sign-in and sign-up pages show Telegram's own button above the email form. `/telegram?next=…` shows it alone; the
  "Telegram orqali kiring" lock sends students there.
- Bot login (9 Dec, owner: "tap, open Telegram, that's all"): the button is a t.me link to @Cefrobot with
  `start=login_<id>`. The page first asks `POST /api/auth/telegram-bot/start` for a request (an HttpOnly cookie ties it to
  this browser, 15 minutes). The student presses Start; the bot's webhook records their Telegram id
  (server/telegram/bot-login.ts); the page polls `POST /api/auth/telegram-bot/claim` (202 = not yet) and is signed in once.
  The bot's webhook is registered by the site itself on the first bot login in production (no /api/telegram/setup step).
  Telegram's web widget (below) is no longer shown; /telegram/callback stays for old links.
- Redirect mode (9 Dec, replaced the same day by the bot login): the widget's `data-onauth` needs eval, which our CSP blocks, so the button never appeared. The button
  now uses `data-auth-url`: after the student confirms, Telegram opens `/telegram/callback?next=…&state=…&id=…&hash=…`. That
  page checks `state` against the one the button saved in this browser's localStorage (so a link made by someone else cannot
  link their Telegram to a signed-in student), posts the fields to the endpoint below, and replaces itself with `next`.
- `POST /api/auth/sign-in/telegram` (server/auth/telegram-plugin.ts) checks the widget's signature with the bot token
  (server/auth/telegram-verify.ts; logins older than a day are refused), then:
  - signed in with email → links Telegram to that account (refused if that Telegram already belongs to another account);
  - Telegram already linked → signs in to that account;
  - otherwise → opens a new account (email `telegram-<id>@telegram.invalid`, never used for mail).
- Free allowances (server/access/access-store.ts `needsTelegram`): accounts made on or after 10 Dec 2026 without Telegram get
  none and see the "telegram_needed" lock. Older accounts, and anything the admin gave by hand or invite rewards, are untouched.
- Admin → Students shows the student's @username and finds students by it.

## Turning it on (owner)

1. BotFather → `/setdomain` → @Cefrobot → `cefro-app.vercel.app`.
2. Vercel → cefro-app-mgm6 → Settings → Environment Variables (Production): `TELEGRAM_BOT_TOKEN` (if not set yet) and
   `TELEGRAM_LOGIN=on`. Redeploy.

Off (`TELEGRAM_LOGIN` unset or "off"): no button anywhere, the endpoint answers 404, nobody needs Telegram.
