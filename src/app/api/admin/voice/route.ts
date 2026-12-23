import { withErrorHandling } from "@/server/http";
import { requireAdmin } from "@/server/access/admin";

/** `GET`: may this account see the Cefro voice button on every page? The owner only; 404 for anyone else. */
export const GET = withErrorHandling(async () => {
  await requireAdmin("owner");
  return Response.json({ on: true }, { headers: { "Cache-Control": "no-store" } });
});
