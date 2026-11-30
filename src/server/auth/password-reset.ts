import "server-only";
import { sendEmail } from "@/server/email/email";
import { logger } from "@/server/logging/logger";

/**
 * The "Parolni unutdingizmi" email. The auth library makes the one-time token (random, stored in auth_verifications, valid
 * for RESET_LINK_MINUTES, deleted when used) and calls this; the link opens CEFRO's own page, /reset-password, which
 * sends the token back with the new password (POST /api/account/reset-password).
 *
 * A failure to send is logged and swallowed: the answer to "Parolni unutdingizmi" must be the same whether or not the
 * address has an account (a sending error only happens for real accounts, so letting it through would tell a stranger
 * which addresses are registered). The student sees "check your email"; the owner sees the error in the logs.
 */
export const RESET_LINK_MINUTES = 60;

export function resetPasswordLink(origin: string, token: string): string {
  return `${origin}/reset-password?token=${encodeURIComponent(token)}`;
}

export function passwordResetEmail(to: string, link: string) {
  const subject = "CEFRO parolingizni tiklang";
  const text = [
    "Salom,",
    "",
    `Kimdir CEFRO hisobingiz (${to}) parolini tiklashni so’radi.`,
    `Yangi parol tanlash uchun shu havolani oching. U bir marta, ${RESET_LINK_MINUTES} daqiqa ishlaydi:`,
    "",
    link,
    "",
    "Agar buni siz so’ramagan bo’lsangiz, bu xatga e’tibor bermang. Parolingiz o’zgarmaydi.",
    "",
    "CEFRO",
  ].join("\n");
  const safeLink = escapeHtml(link);
  const html = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#111;margin:0;padding:24px;">
<p>Salom,</p>
<p>Kimdir CEFRO hisobingiz (${escapeHtml(to)}) parolini tiklashni so’radi.</p>
<p>Yangi parol tanlash uchun shu havolani oching. U bir marta, ${RESET_LINK_MINUTES} daqiqa ishlaydi.</p>
<p><a href="${safeLink}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;">Yangi parol tanlash</a></p>
<p style="font-size:14px;color:#444;">Tugma ishlamasa, shu havolani brauzeringizga nusxalang:<br><a href="${safeLink}" style="color:#111;word-break:break-all;">${safeLink}</a></p>
<p>Agar buni siz so’ramagan bo’lsangiz, bu xatga e’tibor bermang. Parolingiz o’zgarmaydi.</p>
<p>CEFRO</p>
</body></html>`;
  return { to, subject, text, html };
}

export async function sendPasswordResetEmail({ to, origin, token }: { to: string; origin: string; token: string }): Promise<void> {
  try {
    await sendEmail(passwordResetEmail(to, resetPasswordLink(origin, token)));
  } catch (error) {
    // No address and no token in the log line (the token would let anyone reading logs set the password).
    logger.error("Password reset email could not be sent", { error: error instanceof Error ? error.message : String(error) });
  }
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
