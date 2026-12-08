import { withErrorHandling } from "@/server/http";
import { findCurrentUserId } from "@/server/identity/current-user";
import { readInviteCard } from "@/server/growth/invites";
import { HttpError } from "@/server/errors";

/** The caller's own invite card: `{ code, signedUp, scored, towardNext, every, … }`. Signed-in accounts only; 401 for anyone else. */
export const GET = withErrorHandling(async () => {
  const userId = await findCurrentUserId();
  const card = userId ? await readInviteCard(userId) : null;
  if (!card) throw new HttpError(401, "account_required", "Hisob kerak.");
  return Response.json({ invite: card }, { headers: { "Cache-Control": "no-store" } });
});
