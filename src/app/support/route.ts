import { PRICING } from "@/config/pricing";
import { DEFAULT_ACCESS_SETTINGS, telegramUrl } from "@/domain/access";
import { userCodeOf } from "@/domain/credits";
import { accessRequestUrl } from "@/domain/telegram";
import { readAccessSettings } from "@/server/access/access-store";
import { findCurrentUserId } from "@/server/identity/current-user";
import { logger } from "@/server/logging/logger";

/**
 * "Telegram orqali yozish": the support Telegram the owner set on /admin (domain/access.ts). Mock mode (`?mock=1`) reads
 * nothing and opens the default. A database problem still opens the default: asking for help must always work.
 */
export async function GET(request: Request) {
  let handle = DEFAULT_ACCESS_SETTINGS.supportTelegram;
  if (new URL(request.url).searchParams.get("mock") !== "1") {
    try {
      handle = (await readAccessSettings()).supportTelegram;
    } catch (error) {
      logger.warn("Support link: settings unavailable, using the default", { error: String(error) });
    }
  }
  // The CEFRO bot gets the student's account code with the request, so the admin knows who is asking.
  if (handle.replace(/^@/, "").toLowerCase() === PRICING.botUsername.toLowerCase()) {
    try {
      const userId = await findCurrentUserId();
      if (userId) return Response.redirect(accessRequestUrl(PRICING.botUsername, userCodeOf(userId)), 302);
    } catch (error) {
      logger.warn("Support link: could not read the account, opening the bot without a code", { error: String(error) });
    }
  }
  return Response.redirect(telegramUrl(handle), 302);
}
