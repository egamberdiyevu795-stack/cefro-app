import { planEventProperties } from "@/domain/pricing/offer";
import { PLAN } from "@/config/pricing";
import { requireAdmin } from "@/server/access/admin";
import { approvePurchaseRequest } from "@/server/access/purchase-requests";
import { capturePostHogEvent } from "@/server/analytics/track";
import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { tellStudentPlanApproved } from "@/server/telegram/bot";

/** `POST { "id": "<request id>" }`: approve a payment request from /admin/payments (owner only; 404 for anyone else). */
export const POST = withErrorHandling(async (request: Request) => {
  const admin = await requireAdmin("owner");
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  if (typeof body?.id !== "string" || !body.id) throw new HttpError(400, "invalid_body", "Missing request id.");
  const result = await approvePurchaseRequest(body.id, admin.email);
  if (!result.ok) return Response.json({ ok: false, reason: result.reason }, { status: 409, headers: { "Cache-Control": "no-store" } });
  await capturePostHogEvent(result.userId, "purchase_completed", { ...planEventProperties(PLAN), plan_until: result.until.toISOString(), approved_via: "admin_payments" });
  const told = result.telegramChatId ? await tellStudentPlanApproved(result.telegramChatId, result.until, result.mocks).catch(() => false) : false;
  return Response.json({ ok: true, until: result.until.toISOString(), told }, { headers: { "Cache-Control": "no-store" } });
});
