import { normaliseTelegram, parseAmount, MAX_AMOUNT } from "@/domain/access";
import { parseInviteEvery, MAX_INVITE_EVERY } from "@/domain/growth/invites";
import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { readAccessSettings, saveAccessSettings } from "@/server/access/access-store";
import { requireAdmin } from "@/server/access/admin";

/**
 * The defaults every account gets (domain/access.ts) and the invite rule: `GET`, and
 * `PUT { freeMocks, freePracticePerDay, freeRetries, inviteEvery, supportTelegram }`. Owner only; 404 for anyone else.
 */
export const GET = withErrorHandling(async () => {
  await requireAdmin("owner");
  return Response.json({ settings: await readAccessSettings() }, { headers: { "Cache-Control": "no-store" } });
});

export const PUT = withErrorHandling(async (request: Request) => {
  const admin = await requireAdmin("owner");
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const freeMocks = parseAmount(body?.freeMocks);
  const freePracticePerDay = parseAmount(body?.freePracticePerDay);
  const freeRetries = parseAmount(body?.freeRetries);
  const inviteEvery = parseInviteEvery(body?.inviteEvery);
  const supportTelegram = normaliseTelegram(body?.supportTelegram);
  if (freeMocks === null || freePracticePerDay === null || freeRetries === null) throw new HttpError(400, "invalid_amount", `Use a whole number from 0 to ${MAX_AMOUNT}.`);
  if (inviteEvery === null) throw new HttpError(400, "invalid_invite_every", `Friends per full mock: a whole number from 1 to ${MAX_INVITE_EVERY}.`);
  if (!supportTelegram) throw new HttpError(400, "invalid_telegram", "Enter a Telegram username, for example @eu_o5.");
  const settings = { freeMocks, freePracticePerDay, freeRetries, inviteEvery, supportTelegram };
  await saveAccessSettings(admin.userId, settings);
  return Response.json({ settings }, { headers: { "Cache-Control": "no-store" } });
});
