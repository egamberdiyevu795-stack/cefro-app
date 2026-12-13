import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { requireAdmin } from "@/server/access/admin";
import { normaliseCardNumber, normaliseHolder, savePaymentCard } from "@/server/access/payment-card";

/** The card the bot shows to paying students: `PUT { number, holder }`. Owner only; 404 for anyone else. */
export const PUT = withErrorHandling(async (request: Request) => {
  const admin = await requireAdmin("owner");
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const number = normaliseCardNumber(body?.number);
  const holder = normaliseHolder(body?.holder);
  if (!number) throw new HttpError(400, "invalid_card", "Enter the 16-digit card number.");
  if (!holder) throw new HttpError(400, "invalid_holder", "Enter the card holder's name.");
  await savePaymentCard(admin.userId, { number, holder });
  return Response.json({ card: { number, holder } }, { headers: { "Cache-Control": "no-store" } });
});
