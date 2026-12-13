import { normaliseName, signUpNameProblem } from "@/domain/account";
import { getAuth } from "@/server/auth/auth";
import { authLimiters, clientIp, countPasswordFailure, passwordFailureBlocked } from "@/server/auth/auth-limits";
import { HttpError } from "@/server/errors";
import { errorResponse, isCrossSite, readBodyWithLimit, withErrorHandling } from "@/server/http";

/**
 * The only authentication endpoints CEFRO exposes, served by the auth library (see server/auth/auth.ts):
 *
 *   POST /api/auth/sign-up/email   create an account (and sign in)
 *   POST /api/auth/sign-in/email   sign in
 *   POST /api/auth/sign-in/telegram        sign in with the Telegram Login Widget's data
 *   POST /api/auth/telegram-bot/start      bot login: a request and its t.me link (server/telegram/bot-login.ts)
 *   POST /api/auth/telegram-bot/claim      bot login: signs in once Start was pressed in Telegram
 *   POST /api/auth/sign-out        end the session
 *   GET  /api/auth/reminder-login  one-time sign-in from a Telegram reminder's button, then the lesson (server/telegram/reminder-login.ts)
 *   GET  /api/auth/telegram-bot/finish     one-time sign-in from the bot's button after Start, in any browser (server/telegram/bot-login.ts)
 *
 * Everything else the library can do (session listing, user updates, password changes, OAuth callbacks…) is not
 * exposed: unused surface is closed, not configured. This wrapper adds abuse limits and removes the raw session
 * token from response bodies (the session travels only in the HttpOnly cookie). It makes no authentication decision.
 */
const ALLOWED = ["/sign-up/email", "/sign-in/email", "/sign-in/telegram", "/telegram-bot/start", "/telegram-bot/claim", "/sign-out"] as const;
type AllowedPath = (typeof ALLOWED)[number];

const limited = (code: string, message: string, retryAfterSeconds: number) => errorResponse(429, code, message, retryAfterSeconds);
const notFound = () => errorResponse(404, "not_found", "Topilmadi.");

function allowedPath(request: Request): AllowedPath | null {
  const pathname = new URL(request.url).pathname.replace(/\/+$/, "");
  return ALLOWED.find((path) => pathname === `/api/auth${path}`) ?? null;
}

/** The only links a person opens (GET): a reminder's one-tap sign-in, and the bot's "CEFRO’ga kirish" button after Start. */
const GET_PATHS = new Set(["/api/auth/reminder-login", "/api/auth/telegram-bot/finish"]);

export async function GET(request?: Request) {
  if (!request || !GET_PATHS.has(new URL(request.url).pathname.replace(/\/+$/, ""))) return notFound();
  const response = await (await getAuth()).handler(request);
  return withoutSessionToken(response);
}

/** Credentials are tiny; anything larger is refused before it is buffered or parsed (Content-Length may be missing or false). */
const MAX_AUTH_BODY_BYTES = 8 * 1024;

async function handlePost(original: Request) {
  const path = allowedPath(original);
  if (!path) return notFound();
  if (isCrossSite(original)) return errorResponse(403, "cross_site_request", "Bu so’rov CEFRO’dan yuborilmagan.");
  let request: Request;
  try {
    const body = await readBodyWithLimit(original, MAX_AUTH_BODY_BYTES, () => new HttpError(413, "request_too_large", "So’rov juda katta."));
    request = new Request(original.url, { method: original.method, headers: original.headers, body: new Uint8Array(body) });
  } catch (error) {
    if (error instanceof HttpError) return errorResponse(error.status, error.code, error.publicMessage);
    throw error;
  }
  const limits = authLimiters();
  const ip = clientIp(request);

  if (path === "/sign-up/email") {
    const named = await withCheckedName(request);
    if (named instanceof Response) return named;
    request = named;
    const perIp = limits.registerByIp.hit(ip);
    if (!perIp.allowed) return limited("registration_rate_limited", "Bu tarmoqdan juda ko’p hisob ochildi. Keyinroq qayta urinib ko’ring.", perIp.retryAfterSeconds);
    const total = limits.registerGlobal.hit("all");
    if (!total.allowed) return limited("registration_rate_limited", "Ro’yxatdan o’tish vaqtincha ishlamayapti. Keyinroq qayta urinib ko’ring.", total.retryAfterSeconds);
    return withoutSessionToken(await (await getAuth()).handler(request));
  }

  if (path === "/sign-in/email") {
    const email = await emailOf(request);
    for (const state of [passwordFailureBlocked(email, ip), limits.loginByIp.isBlocked(ip)]) {
      if (state.blocked) {
        return limited("login_rate_limited", "Kirish urinishlari juda ko’p muvaffaqiyatsiz bo’ldi. Bir necha daqiqa kutib, qayta urinib ko’ring.", state.retryAfterSeconds);
      }
    }
    const response = await (await getAuth()).handler(request);
    if (response.status >= 400) {
      countPasswordFailure(email, ip);
      limits.loginByIp.hit(ip);
    }
    return withoutSessionToken(response);
  }

  if (path === "/sign-in/telegram") {
    // Telegram sign-in (server/auth/telegram-plugin.ts): failed attempts count against the same per-address limit as passwords.
    const state = limits.loginByIp.isBlocked(ip);
    if (state.blocked) return limited("login_rate_limited", "Kirish urinishlari juda ko’p muvaffaqiyatsiz bo’ldi. Bir necha daqiqa kutib, qayta urinib ko’ring.", state.retryAfterSeconds);
    const response = await (await getAuth()).handler(request);
    if (response.status >= 400) limits.loginByIp.hit(ip);
    return withoutSessionToken(response);
  }

  if (path === "/telegram-bot/claim") {
    // Bot login (server/telegram/bot-login.ts): polled every few seconds while the student is in Telegram (202 = not yet);
    // only a refused claim counts against the per-address limit.
    const state = limits.loginByIp.isBlocked(ip);
    if (state.blocked) return limited("login_rate_limited", "Kirish urinishlari juda ko’p muvaffaqiyatsiz bo’ldi. Bir necha daqiqa kutib, qayta urinib ko’ring.", state.retryAfterSeconds);
    const response = await (await getAuth()).handler(request);
    if (response.status >= 400) limits.loginByIp.hit(ip);
    if (response.status === 200 && (await response.clone().json().catch(() => null))?.pending === true) return Response.json({ pending: true }, { status: 202 });
    return withoutSessionToken(response);
  }

  return (await getAuth()).handler(request);
}

/** Wrapped so an unreachable database answers 503 (with the standard error body) instead of an unhandled 500. */
export const POST = withErrorHandling(handlePost);

/**
 * Sign-up's name: optional. Empty = no name (stored as none: never made from the email, see server/auth/auth.ts).
 * Otherwise 1–50 characters after trimming and not an email address, or a 400 `invalid_name` with the reason. The
 * name is passed on trimmed. A body that is not JSON is passed on unchanged (the library rejects it itself).
 */
async function withCheckedName(request: Request): Promise<Request | Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.clone().json()) as Record<string, unknown>;
  } catch {
    return request;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return request;
  const problem = signUpNameProblem(body.name);
  if (problem) return errorResponse(400, "invalid_name", problem);
  const name = typeof body.name === "string" ? normaliseName(body.name) : "";
  const headers = new Headers(request.headers);
  headers.delete("content-length"); // the body changed length
  return new Request(request.url, { method: request.method, headers, body: JSON.stringify({ ...body, name }) });
}

/** The email from a JSON sign-in body, or a constant when it cannot be read (the library rejects such requests itself). */
async function emailOf(request: Request): Promise<string> {
  try {
    const body = (await request.clone().json()) as { email?: unknown };
    return typeof body.email === "string" ? body.email : "(none)";
  } catch {
    return "(unreadable)";
  }
}

/**
 * A successful sign-in or sign-up answers `{ "ok": true, "userId": … }` and nothing else: the library's body carries the
 * raw session token and the user record, and the browser needs neither (the session lives in the HttpOnly cookie;
 * /api/account/me says who is signed in). The one thing kept is the new account's own id, so the browser can tell
 * PostHog analytics who just signed in (`posthog.identify`). Errors are passed through. Headers, including every
 * Set-Cookie, are carried over.
 */
async function withoutSessionToken(response: Response): Promise<Response> {
  if (response.status !== 200 || !response.headers.get("content-type")?.includes("application/json")) return response;
  const userId = await userIdOf(response);
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(JSON.stringify(userId ? { ok: true, userId } : { ok: true }), { status: 200, headers });
}

/** The signed-in account's id from the library's success body (`user.id`), or null when the body has none. */
async function userIdOf(response: Response): Promise<string | null> {
  try {
    const body = (await response.clone().json()) as { user?: { id?: unknown } } | null;
    return typeof body?.user?.id === "string" && body.user.id ? body.user.id : null;
  } catch {
    return null;
  }
}
