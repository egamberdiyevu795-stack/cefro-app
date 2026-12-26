import { cookies, headers } from "next/headers";
import { APIError } from "better-auth/api";
import { isDeleteConfirmed } from "@/domain/account";
import { DELETE_COPY } from "@/content/copy/account";
import { hasPassword } from "@/server/account/account-store";
import { deleteAccount } from "@/server/account/delete-account";
import { signedInJustNow } from "@/server/account/fresh-sign-in";
import { getAuth } from "@/server/auth/auth";
import { clientIp, countPasswordFailure, passwordFailureBlocked } from "@/server/auth/auth-limits";
import { HttpError } from "@/server/errors";
import { errorResponse, isCrossSite, withErrorHandling } from "@/server/http";
import { requireAuthenticated } from "@/server/identity/current-user";
import { SESSION_COOKIE_NAMES, USER_COOKIE_NAME } from "@/server/identity/user-cookie";
import { logger } from "@/server/logging/logger";

/**
 * "Hisobimni o’chirish" (Account page). `POST { "password": "…", "confirm": "DELETE" }`, signed in only, the caller's own
 * account. The password is checked by the auth library (wrong ones count like failed sign-ins, per email). A Telegram
 * account has no password: it needs a Telegram sign-in from the last minutes instead (403 `sign_in_again` without one). Then
 * everything is deleted (server/account/delete-account.ts), audio included, and this browser's cookies are cleared.
 * Cross-site requests are refused; anything but "DELETE", or a wrong password, is a 400 and deletes nothing.
 */
export const POST = withErrorHandling(async (request: Request) => {
  if (isCrossSite(request)) return errorResponse(403, "cross_site_request", "Bu so’rov CEFRO’dan yuborilmagan.");
  const user = await requireAuthenticated();
  const body = (await request.json().catch(() => null)) as { confirm?: unknown; password?: unknown } | null;
  if (!isDeleteConfirmed(body?.confirm)) throw new HttpError(400, "not_confirmed", "Tasdiqlash uchun DELETE deb yozing.");
  if (await hasPassword(user.userId)) {
    const refused = await checkPassword(request, user.email, typeof body?.password === "string" ? body.password : "");
    if (refused) return refused;
  } else if (!(await signedInJustNow())) {
    throw new HttpError(403, "sign_in_again", DELETE_COPY.signInAgain);
  }

  const summary = await deleteAccount(user.userId);
  logger.info("Hisob o’chirildi", { ...summary });

  const jar = await cookies();
  for (const name of [...SESSION_COOKIE_NAMES, USER_COOKIE_NAME]) jar.set(name, "", { maxAge: 0, path: "/", secure: name.startsWith("__Secure-") || undefined });
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});

/** The account's password, checked by the auth library. A response when there were too many wrong ones; a 400 when it is missing or wrong. */
async function checkPassword(request: Request, email: string, password: string): Promise<Response | null> {
  if (!password) throw new HttpError(400, "password_required", "Parolingizni kiriting.");

  const ip = clientIp(request);
  const blocked = passwordFailureBlocked(email, ip);
  if (blocked.blocked) {
    return errorResponse(429, "password_rate_limited", "Parol juda ko’p marta noto’g’ri kiritildi. Bir necha daqiqa kutib, qayta urinib ko’ring.", blocked.retryAfterSeconds);
  }
  try {
    await (await getAuth()).api.verifyPassword({ body: { password }, headers: await headers() });
  } catch (error) {
    if (error instanceof APIError) {
      countPasswordFailure(email, ip);
      throw new HttpError(400, "wrong_password", "Parol noto’g’ri.");
    }
    throw error;
  }
  return null;
}
