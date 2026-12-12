import "server-only";
import { eq } from "drizzle-orm";
import type { BetterAuthPlugin, GenericEndpointContext } from "better-auth";
import { APIError, createAuthEndpoint, getSessionFromCtx } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { getEnv } from "@/server/config/env";
import type { Db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { LOGIN_COOKIE, LOGIN_PAYLOAD_PREFIX, LOGIN_TTL_SECONDS, claimLoginRequest, createLoginRequest } from "@/server/telegram/bot-login";
import { registerWebhook } from "@/server/telegram/bot";
import { REMINDER_SOURCE, reminderLoginIdentifier, safeLessonPath } from "@/server/telegram/reminder-login";
import { telegramEmail, verifyTelegramLogin, type TelegramIdentity } from "./telegram-verify";

/**
 * "Telegram orqali kirish" (Umid, 8 Dec): `POST /api/auth/sign-in/telegram` with the Telegram Login Widget's data. A valid login
 * signs in the account linked to that Telegram id, or creates one (no password; a placeholder email the auth library needs).
 * The session is made and its cookie set by the auth library itself, exactly as its own magic-link sign-in does. Off (404) unless
 * TELEGRAM_LOGIN is "on" and TELEGRAM_BOT_TOKEN is set.
 */

/** @Cefrobot: the widget's bot (BotFather /setdomain must list this site). */
export const TELEGRAM_BOT_NAME = "Cefrobot";

/** The bot name for the widget while Telegram login is on, else null (no button shown anywhere). */
export function telegramBotName(): string | null {
  return telegramLoginToken() ? TELEGRAM_BOT_NAME : null;
}

/** The bot token while Telegram login is on, else null. */
export function telegramLoginToken(): string | null {
  const env = getEnv();
  return env.TELEGRAM_LOGIN === "on" && env.TELEGRAM_BOT_TOKEN ? env.TELEGRAM_BOT_TOKEN : null;
}
/**
 * Sign in with a Telegram identity that was already proved (the Login Widget's signature, or Start pressed in the bot), set the
 * session cookie and answer. `linkToCurrent`: a student signed in with email gets Telegram linked to THAT account (keeps its mocks
 * and history), unless that Telegram account already belongs to another CEFRO account.
 */
async function finishTelegramSignIn(ctx: AuthCtx, db: Db, identity: TelegramIdentity) {
  const { id, username, firstName } = identity;
  const linked = await db.select({ id: users.id }).from(users).where(eq(users.telegramId, id)).get();
  const current = await getSessionFromCtx(ctx).catch(() => null);
  if (current && linked && linked.id !== current.user.id) {
    throw new APIError("CONFLICT", { code: "telegram_already_linked", message: "Bu Telegram hisobi boshqa CEFRO hisobiga ulangan. O’sha hisob bilan kiring." });
  }
  let user = current ? await ctx.context.internalAdapter.findUserById(current.user.id) : linked ? await ctx.context.internalAdapter.findUserById(linked.id) : null;
  let isNewUser = false;
  if (!user) {
    user = (await ctx.context.internalAdapter.findUserByEmail(telegramEmail(id)))?.user ?? null;
  }
  if (!user) {
    user = await ctx.context.internalAdapter.createUser({ email: telegramEmail(id), emailVerified: false, name: firstName ?? "" }, { method: "telegram" } as never);
    isNewUser = true;
  }
  if (!user) throw new APIError("INTERNAL_SERVER_ERROR", { message: "Hisob ochilmadi." });
  // Link (or refresh) the Telegram id and username. The id is unique: one Telegram account, one CEFRO account.
  await db.update(users).set({ telegramId: id, telegramUsername: username, telegramLinkedAt: new Date().toISOString() }).where(eq(users.id, user.id)).run();
  const session = await ctx.context.internalAdapter.createSession(user.id);
  if (!session) throw new APIError("INTERNAL_SERVER_ERROR", { message: "Kirib bo’lmadi." });
  await setSessionCookie(ctx, { session, user });
  return ctx.json({ user: { id: user.id }, newUser: isNewUser });
}

type AuthCtx = GenericEndpointContext;

const FAILED = "Telegram orqali kirib bo’lmadi. Qayta urinib ko’ring.";

export function telegramLogin(db: Db): BetterAuthPlugin {
  return {
    id: "telegram-login",
    endpoints: {
      signInTelegram: createAuthEndpoint("/sign-in/telegram", { method: "POST" }, async (ctx) => {
        const token = telegramLoginToken();
        if (!token) throw new APIError("NOT_FOUND", { message: "Topilmadi." });
        const verdict = verifyTelegramLogin(ctx.body, token);
        if (!verdict.ok) {
          throw new APIError("UNAUTHORIZED", { code: verdict.reason === "expired" ? "telegram_login_expired" : "telegram_login_invalid", message: FAILED });
        }
        return finishTelegramSignIn(ctx, db, verdict.identity);
      }),
      // Bot login (9 Dec): a new request; the answer is the t.me link, the browser secret goes only into an HttpOnly cookie.
      telegramBotStart: createAuthEndpoint("/telegram-bot/start", { method: "POST" }, async (ctx) => {
        const token = telegramLoginToken();
        if (!token) throw new APIError("NOT_FOUND", { message: "Topilmadi." });
        await ensureWebhook(token, ctx.request?.url ?? ctx.context.baseURL).catch(() => undefined);
        const { id, browserSecret } = await createLoginRequest(db);
        ctx.setCookie(LOGIN_COOKIE, browserSecret, { httpOnly: true, secure: getEnv().NODE_ENV === "production", sameSite: "lax", path: "/api/auth", maxAge: LOGIN_TTL_SECONDS });
        return ctx.json({ id, url: `https://t.me/${TELEGRAM_BOT_NAME}?start=${LOGIN_PAYLOAD_PREFIX}${id}` });
      }),
      // Bot login: "did they press Start?" 202 while not yet; signs in once Start was pressed in Telegram.
      telegramBotClaim: createAuthEndpoint("/telegram-bot/claim", { method: "POST" }, async (ctx) => {
        if (!telegramLoginToken()) throw new APIError("NOT_FOUND", { message: "Topilmadi." });
        const id = typeof (ctx.body as { id?: unknown } | undefined)?.id === "string" ? (ctx.body as { id: string }).id : "";
        const claim = await claimLoginRequest(db, id, ctx.getCookie(LOGIN_COOKIE));
        if (claim.state === "pending") return ctx.json({ pending: true }); // the route answers this as 202
        if (claim.state === "invalid") throw new APIError("UNAUTHORIZED", { code: "telegram_login_invalid", message: FAILED });
        ctx.setCookie(LOGIN_COOKIE, "", { httpOnly: true, path: "/api/auth", maxAge: 0 });
        return finishTelegramSignIn(ctx, db, claim.identity);
      }),
      // One-tap sign-in from a Telegram reminder's button (server/telegram/reminder-login.ts). Always ends on the lesson.
      reminderLogin: createAuthEndpoint("/reminder-login", { method: "GET" }, async (ctx) => {
        const query = (ctx.query ?? {}) as { token?: unknown; step?: unknown };
        const lesson = new URL(safeLessonPath(typeof query.step === "string" ? query.step : null), ctx.context.baseURL);
        lesson.searchParams.set("manba", REMINDER_SOURCE);
        const token = typeof query.token === "string" && /^[A-Za-z0-9_-]{43}$/.test(query.token) ? query.token : null;
        const current = await getSessionFromCtx(ctx).catch(() => null);
        if (token) {
          const row = await ctx.context.internalAdapter.consumeVerificationValue(reminderLoginIdentifier(token));
          const userId = row?.value ?? null;
          // Already signed in (to this account or another one): keep that session; the link is spent either way.
          if (userId && !current) {
            const user = await ctx.context.internalAdapter.findUserById(userId);
            const session = user ? await ctx.context.internalAdapter.createSession(user.id) : null;
            if (user && session) await setSessionCookie(ctx, { session, user });
          }
        }
        throw ctx.redirect(lesson.toString());
      }),
    },
    rateLimit: [
      { pathMatcher: (path) => path === "/reminder-login", window: 60, max: 30 },
      { pathMatcher: (path) => path === "/sign-in/telegram", window: 60, max: 30 },
      { pathMatcher: (path) => path === "/telegram-bot/start", window: 60, max: 20 },
      { pathMatcher: (path) => path === "/telegram-bot/claim", window: 60, max: 120 },
    ],
  };
}

let webhookRegisteredFor: string | null = null;

/**
 * Connect @Cefrobot to this site the first time anyone asks for a bot login (no setup step for the owner). Production only:
 * a Preview must never take the bot's webhook away from the live site. Once per server instance; Telegram treats a repeat
 * as a no-op.
 */
async function ensureWebhook(token: string, siteUrl: string): Promise<void> {
  if (getEnv().VERCEL_ENV !== "production") return;
  const origin = new URL(siteUrl).origin;
  if (webhookRegisteredFor === origin) return;
  if (await registerWebhook(token, origin)) webhookRegisteredFor = origin;
}
