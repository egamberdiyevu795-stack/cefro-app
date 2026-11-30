import { withErrorHandling } from "@/server/http";
import { addMocksByUserCode, requireAdmin } from "@/server/access/admin";

/** `POST { userCode, mocks }`: add mock credits to the account with that user code (logged). ADMIN_EMAILS only; 404 for anyone else. */
export const POST = withErrorHandling(async (request: Request) => {
  const admin = await requireAdmin("owner");
  const body = (await request.json().catch(() => null)) as { userCode?: unknown; mocks?: unknown } | null;
  const student = await addMocksByUserCode(admin, body?.userCode, body?.mocks);
  return Response.json({ student }, { headers: { "Cache-Control": "no-store" } });
});
