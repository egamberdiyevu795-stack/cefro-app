import { planEventProperties } from "@/domain/pricing/offer";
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
  // A mock-only product (days 0) leaves the lessons as they are: no plan date in the event or the message.
  const until = result.product.days > 0 ? result.until : null;
  await capturePostHogEvent(result.userId, "purchase_completed", { ...planEventProperties(result.product), ...(until ? { plan_until: until.toISOString() } : {}), approved_via: "admin_payments" });
  const told = result.telegramChatId ? await tellStudentPlanApproved(result.telegramChatId, until, result.mocks).catch(() => false) : false;
  return Response.json({ ok: true, until: until?.toISOString() ?? null, product: result.product.id, told }, { headers: { "Cache-Control": "no-store" } });
});
