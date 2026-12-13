import { recordSiteRequest } from "@/server/access/purchase-requests";
import { withErrorHandling } from "@/server/http";
import { getCurrentUserId } from "@/server/identity/current-user";

/**
 * `POST { "reason"?: string, "packageId"?: string }`: the caller tapped a buy button on /pricing (the plan or one mock). Kept on /admin/payments before Telegram opens,
 * so the owner sees the request even when the student never presses Start in the bot. Always the caller's own account.
 */
export const POST = withErrorHandling(async (request: Request) => {
  const body = (await request.json().catch(() => null)) as { reason?: unknown; packageId?: unknown } | null;
  const reason = typeof body?.reason === "string" ? body.reason : null;
  const packageId = typeof body?.packageId === "string" ? body.packageId : null;
  await recordSiteRequest(await getCurrentUserId(), reason, new Date(), packageId);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
