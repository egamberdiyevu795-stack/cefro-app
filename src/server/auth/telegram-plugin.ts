import "server-only";
import { eq } from "drizzle-orm";
import type { BetterAuthPlugin, GenericEndpointContext } from "better-auth";
import { APIError, createAuthEndpoint, getSessionFromCtx } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { WELCOME_PATH } from "@/features/entry/welcome";
import { capturePostHogEvent } from "@/server/analytics/track";
import { getEnv } from "@/server/config/env";
import type { Db } from "@/server/db/client";
import { authSessions, purchaseRequests, speakingAttempts, users } from "@/server/db/schema";
import { mergeProgress, parseProgress } from "@/domain/lessons/progress";
import { isPlaceholderEmail } from "@/domain/account";
import {
  LOGIN_COOKIE,
  LOGIN_PAYLOAD_PREFIX,
  LOGIN_TTL_SECONDS,
  claimConfirmedLoginRequest,
  claimLoginRequest,
  createLoginRequest,
  findOpenLoginRequest,
  loginNextPath,
  setLoginNextPath,
  loginFinishIdentifier,
} from "@/server/telegram/bot-login";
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
  const { userId, isNewUser } = await signInTelegramIdentity(ctx, db, identity);
  return ctx.json({ user: { id: userId }, newUser: isNewUser });
}

/** The sign-in itself (account found, linked or opened; session cookie set), for the JSON endpoints and the bot's button. */
async function signInTelegramIdentity(ctx: AuthCtx, db: Db, identity: TelegramIdentity): Promise<{ userId: string; isNewUser: boolean }> {
  const { id, username, firstName } = identity;
  const linked = await db.select({ id: users.id }).from(users).where(eq(users.telegramId, id)).get();
  let current = await getSessionFromCtx(ctx).catch(() => null);
  // 25 Dec: a Telegram account belongs to one Telegram. Another Telegram signing in on the same browser (a shared phone) is
  // another person: they get their own account, and never take over the one that was signed in here.
  if (current && isPlaceholderEmail(current.user.email)) {
    const own = await db.select({ telegramId: users.telegramId }).from(users).where(eq(users.id, current.user.id)).get();
    if (own?.telegramId && own.telegramId !== id) current = null;
  }
  if (current && linked && linked.id !== current.user.id) {
    // 15 Dec (PostHog: one student retried 6 times, stuck before the next lesson): a bare Telegram-only account (made by the
    // bot's button, nothing paid, no scored answer) gives its Telegram and its lesson progress to the account signed in here.
    if (!(await releaseBareTelegramAccount(db, linked.id, id, current.user.id))) {
      throw new APIError("CONFLICT", { code: "telegram_already_linked", message: "Bu Telegram hisobi boshqa CEFRO hisobiga ulangan. O’sha hisob bilan kiring." });
    }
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
  return { userId: user.id, isNewUser };
}

/**
 * A Telegram account opened by mistake (a second account for the same student): only Telegram's placeholder email, no plan,
 * no mocks granted, no scored answer, no speaking attempt, no payment request. Its Telegram moves to `intoUserId`, its lesson
 * progress and exam date join that account, it is signed out everywhere and left as a tombstone. False (and nothing changed)
 * for any other account: then the student must sign in with that account.
 */
export async function releaseBareTelegramAccount(db: Db, fromUserId: string, telegramId: string, intoUserId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const from = await tx.select().from(users).where(eq(users.id, fromUserId)).get();
    const into = await tx.select().from(users).where(eq(users.id, intoUserId)).get();
    if (!from || !into || from.mergedIntoUserId || into.mergedIntoUserId) return false;
    const bare =
      from.email === telegramEmail(telegramId) &&
      !from.planUntil &&
      from.mocksGranted === 0 &&
      !from.mocksUnlimited &&
      !from.firstScoredAt &&
      from.role === "student";
    if (!bare) return false;
    const attempt = await tx.select({ id: speakingAttempts.id }).from(speakingAttempts).where(eq(speakingAttempts.userId, fromUserId)).get();
    const purchase = await tx.select({ id: purchaseRequests.id }).from(purchaseRequests).where(eq(purchaseRequests.userId, fromUserId)).get();
    if (attempt || purchase) return false;
    await tx.update(users).set({ telegramId: null, telegramUsername: null, mergedIntoUserId: intoUserId }).where(eq(users.id, fromUserId)).run();
    const patch: Partial<typeof users.$inferInsert> = {};
    if (from.lessonProgress) {
      patch.lessonProgress = JSON.stringify(into.lessonProgress ? mergeProgress(parseProgress(into.lessonProgress), parseProgress(from.lessonProgress)) : parseProgress(from.lessonProgress));
    }
    if (!into.examDate && !into.examDateSkippedAt && from.examDate) patch.examDate = from.examDate;
    if (Object.keys(patch).length > 0) await tx.update(users).set(patch).where(eq(users.id, intoUserId)).run();
    await tx.delete(authSessions).where(eq(authSessions.userId, fromUserId)).run();
    return true;
  });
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
        // A reload keeps this browser's open request (bot-login.ts findOpenLoginRequest): the Start pressed in Telegram still counts.
        // Where the student is going (the lesson they picked): the bot's button takes them there too (14 Dec).
        const next = (ctx.body as { next?: unknown } | undefined)?.next;
        const open = await findOpenLoginRequest(db, ctx.getCookie(LOGIN_COOKIE));
        if (open) {
          await setLoginNextPath(db, open, next);
          return ctx.json({ id: open, url: `https://t.me/${TELEGRAM_BOT_NAME}?start=${LOGIN_PAYLOAD_PREFIX}${open}`, reused: true });
        }
        const { id, browserSecret } = await createLoginRequest(db, new Date(), loginNextPath(next));
        ctx.setCookie(LOGIN_COOKIE, browserSecret, { httpOnly: true, secure: getEnv().NODE_ENV === "production", sameSite: "lax", path: "/api/auth", maxAge: LOGIN_TTL_SECONDS });
        return ctx.json({ id, url: `https://t.me/${TELEGRAM_BOT_NAME}?start=${LOGIN_PAYLOAD_PREFIX}${id}` });
      }),
      // Bot login: "did they press Start?" 202 while not yet; signs in once Start was pressed in Telegram.
      telegramBotClaim: createAuthEndpoint("/telegram-bot/claim", { method: "POST" }, async (ctx) => {
        if (!telegramLoginToken()) throw new APIError("NOT_FOUND", { message: "Topilmadi." });
        const id = typeof (ctx.body as { id?: unknown } | undefined)?.id === "string" ? (ctx.body as { id: string }).id : "";
        const claim = await claimLoginRequest(db, id, ctx.getCookie(LOGIN_COOKIE));
        if (claim.state === "pending") return ctx.json({ pending: true }); // the route answers this as 202
        // 14 Dec: every non-pending outcome goes to PostHog by request id (telegram_login_opened → telegram_start_received →
        // this), so a student who "pressed Start and nothing changed" shows exactly why.
        const logClaim = (result: string, detail?: string) =>
          void capturePostHogEvent(`telegram-login:${id || "none"}`, "telegram_claim_result", { request_id: id, result, detail: detail ?? null }).catch(() => undefined);
        if (claim.state === "invalid") {
          logClaim("refused", claim.reason);
          throw new APIError("UNAUTHORIZED", { code: "telegram_login_invalid", message: FAILED });
        }
        ctx.setCookie(LOGIN_COOKIE, "", { httpOnly: true, path: "/api/auth", maxAge: 0 });
        try {
          const { userId, isNewUser } = await signInTelegramIdentity(ctx, db, claim.identity);
          logClaim("signed_in");
          // 15 Dec: sign-ups through this page were missing from PostHog (only the bot's button was counted).
          await capturePostHogEvent(userId, isNewUser ? "user_signed_up" : "user_signed_in", { method: "telegram", via: "claim" }).catch(() => undefined);
          return ctx.json({ user: { id: userId }, newUser: isNewUser });
        } catch (error) {
          logClaim("sign_in_failed", error instanceof APIError ? String(error.body?.code ?? error.status) : "error");
          throw error;
        }
      }),
      // The bot's "CEFRO’ga kirish" button after Start (bot-login.ts LOGIN_FINISH_PATH): finishes the sign-in in whatever browser
      // opens it, then Home (a new account: the welcome screen). Used, expired or unknown: the sign-in page, never an error page.
      telegramBotFinish: createAuthEndpoint("/telegram-bot/finish", { method: "GET" }, async (ctx) => {
        const fallback = new URL("/login", ctx.context.baseURL).toString();
        if (!telegramLoginToken()) throw ctx.redirect(fallback);
        const query = (ctx.query ?? {}) as { token?: unknown };
        const token = typeof query.token === "string" && /^[A-Za-z0-9_-]{43}$/.test(query.token) ? query.token : null;
        const row = token ? await ctx.context.internalAdapter.consumeVerificationValue(loginFinishIdentifier(token)) : null;
        const claim = row?.value ? await claimConfirmedLoginRequest(db, row.value) : { state: "invalid" as const };
        if (claim.state !== "ok") throw ctx.redirect(fallback);
        let signedIn: { userId: string; isNewUser: boolean } | null = null;
        try {
          signedIn = await signInTelegramIdentity(ctx, db, claim.identity);
        } catch {
          throw ctx.redirect(fallback); // e.g. this Telegram account belongs to another CEFRO account than the one signed in here
        }
        await capturePostHogEvent(signedIn.userId, signedIn.isNewUser ? "user_signed_up" : "user_signed_in", { method: "telegram", via: "bot_button" });
        // The lesson the student had picked; without one, a new account gets the welcome screen and a returning one Home.
        throw ctx.redirect(new URL(claim.nextPath ?? (signedIn.isNewUser ? WELCOME_PATH : "/"), ctx.context.baseURL).toString());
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
      { pathMatcher: (path) => path === "/telegram-bot/finish", window: 60, max: 30 },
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
