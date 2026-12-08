import "server-only";
import { eq } from "drizzle-orm";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint, getSessionFromCtx } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { getEnv } from "@/server/config/env";
import type { Db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { telegramEmail, verifyTelegramLogin } from "./telegram-verify";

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
export function telegramLogin(db: Db): BetterAuthPlugin {
  return {
    id: "telegram-login",
    endpoints: {
      signInTelegram: createAuthEndpoint("/sign-in/telegram", { method: "POST" }, async (ctx) => {
        const token = telegramLoginToken();
        if (!token) throw new APIError("NOT_FOUND", { message: "Topilmadi." });
        const verdict = verifyTelegramLogin(ctx.body, token);
        if (!verdict.ok) {
          throw new APIError("UNAUTHORIZED", { code: verdict.reason === "expired" ? "telegram_login_expired" : "telegram_login_invalid", message: "Telegram orqali kirib bo’lmadi. Qayta urinib ko’ring." });
        }
        const { id, username, firstName } = verdict.identity;
        const linked = await db.select({ id: users.id }).from(users).where(eq(users.telegramId, id)).get();
        // Already signed in with email: link Telegram to THIS account (keeps its mocks and history), unless that Telegram
        // account already belongs to another CEFRO account.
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
      }),
    },
    rateLimit: [{ pathMatcher: (path) => path === "/sign-in/telegram", window: 60, max: 30 }],
  };
}
