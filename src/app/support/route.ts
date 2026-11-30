import { DEFAULT_ACCESS_SETTINGS, telegramUrl } from "@/domain/access";
import { readAccessSettings } from "@/server/access/access-store";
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
  return Response.redirect(telegramUrl(handle), 302);
}
