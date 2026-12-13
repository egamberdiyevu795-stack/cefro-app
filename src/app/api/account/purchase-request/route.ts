import { recordSiteRequest } from "@/server/access/purchase-requests";
import { withErrorHandling } from "@/server/http";
import { getCurrentUserId } from "@/server/identity/current-user";

/**
 * `POST { "reason"?: string }`: the caller tapped "Sotib olish" on /pricing. Kept on /admin/payments before Telegram opens,
 * so the owner sees the request even when the student never presses Start in the bot. Always the caller's own account.
 */
export const POST = withErrorHandling(async (request: Request) => {
  const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
  const reason = typeof body?.reason === "string" ? body.reason : null;
  await recordSiteRequest(await getCurrentUserId(), reason);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
