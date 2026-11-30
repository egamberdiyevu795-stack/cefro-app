import { parseAccessChange } from "@/domain/access";
import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { changeAccess, requireAdmin } from "@/server/access/admin";

/**
 * One change to one account's access (domain/access.ts): `PATCH { addMocks?, mocksUnlimited?, practicePerDay?,
 * practiceUnlimited?, addRetries?, retriesUnlimited?, accessManager? }`. Owner and access managers (appointing a manager: owner only); 404 for anyone else.
 */
export const PATCH = withErrorHandling(async (request: Request, context: RouteContext<"/api/admin/users/[userId]">) => {
  const admin = await requireAdmin();
  const { userId } = await context.params;
  const parsed = parseAccessChange(await request.json().catch(() => null));
  if ("problem" in parsed) throw new HttpError(400, "invalid_change", parsed.problem);
  return Response.json({ user: await changeAccess(admin, userId, parsed.change) }, { headers: { "Cache-Control": "no-store" } });
});
