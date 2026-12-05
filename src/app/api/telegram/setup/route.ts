import { requireAdmin } from "@/server/access/admin";
import { getEnv } from "@/server/config/env";
import { withErrorHandling } from "@/server/http";
import { registerWebhook } from "@/server/telegram/bot";

export const dynamic = "force-dynamic";

/**
 * Open once, signed in as the owner, after TELEGRAM_BOT_TOKEN is set in Vercel: connects the bot to this site.
 * → 200 `{ ok }`; `ok: false` when the token is missing or Telegram refused it. Owner only (404 for anyone else).
 */
export const GET = withErrorHandling(async (request: Request) => {
  await requireAdmin("owner");
  const token = getEnv().TELEGRAM_BOT_TOKEN;
  const ok = token ? await registerWebhook(token, new URL(request.url).origin) : false;
  return Response.json({ ok, tokenSet: Boolean(token), adminChatSet: Boolean(getEnv().TELEGRAM_ADMIN_CHAT_ID) }, { headers: { "Cache-Control": "no-store" } });
});
