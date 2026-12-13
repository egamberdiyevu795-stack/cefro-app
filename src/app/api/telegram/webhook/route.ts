import { after } from "next/server";
import { getEnv } from "@/server/config/env";
import { errorResponse } from "@/server/http";
import { handleUpdate, isAuthorisedWebhook, type TelegramUpdate } from "@/server/telegram/bot";

export const dynamic = "force-dynamic";
/** The work runs after the answer (`after`), within this limit. */
export const maxDuration = 30;

/**
 * Telegram calls this for every message to the bot, with the secret header set when the webhook was registered
 * (/api/telegram/setup). Anything without the right header is a 401 that runs nothing. Always answers 200 after that, so
 * Telegram does not retry a message the bot could not handle.
 */
export async function POST(request: Request) {
  if (!isAuthorisedWebhook(request.headers.get("x-telegram-bot-api-secret-token"), getEnv().TELEGRAM_BOT_TOKEN)) {
    return errorResponse(401, "unauthorised", "Ruxsat yo’q.");
  }
  const update = (await request.json().catch(() => null)) as TelegramUpdate | null;
  // Answer Telegram at once and do the work right after (13 Dec, "the bot is slow"): Telegram sends a chat's next update
  // only after this one is answered, so a slow database or Telegram call no longer holds up the next message.
  if (update) after(() => handleUpdate(update).catch(() => undefined));
  return Response.json({ ok: true });
}
