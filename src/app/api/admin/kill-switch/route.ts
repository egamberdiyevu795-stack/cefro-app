import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { requireAdmin } from "@/server/access/admin";
import { saveKillSwitch } from "@/server/cost/ai-cost";

/** `PUT { on: boolean }`: the AI kill switch (server/cost/ai-cost.ts). ADMIN_EMAILS only; 404 for anyone else. */
export const PUT = withErrorHandling(async (request: Request) => {
  const admin = await requireAdmin("owner");
  const body = (await request.json().catch(() => null)) as { on?: unknown } | null;
  if (typeof body?.on !== "boolean") throw new HttpError(400, "invalid_body", "Noto’g’ri qiymat.");
  await saveKillSwitch(admin.userId, body.on);
  return Response.json({ on: body.on }, { headers: { "Cache-Control": "no-store" } });
});
