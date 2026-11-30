import { normaliseTelegram, parseAmount, MAX_AMOUNT } from "@/domain/access";
import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { readAccessSettings, saveAccessSettings } from "@/server/access/access-store";
import { requireAdmin } from "@/server/access/admin";

/**
 * The free amounts every account gets and the support Telegram (domain/access.ts): `GET`, and
 * `PUT { freeMocks, freePracticePerDay, supportTelegram, freeRetries, retriesPerMock }`. Owner only; 404 for anyone else.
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
  const supportTelegram = normaliseTelegram(body?.supportTelegram);
  const freeRetries = parseAmount(body?.freeRetries);
  const retriesPerMock = parseAmount(body?.retriesPerMock);
  if (freeMocks === null || freePracticePerDay === null || freeRetries === null || retriesPerMock === null) throw new HttpError(400, "invalid_amount", `Son 0 dan ${MAX_AMOUNT} gacha bo’lsin.`);
  if (!supportTelegram) throw new HttpError(400, "invalid_telegram", "Telegram username’ni yozing, masalan: @eu_o5.");
  const settings = { freeMocks, freePracticePerDay, supportTelegram, freeRetries, retriesPerMock };
  await saveAccessSettings(admin.userId, settings);
  return Response.json({ settings }, { headers: { "Cache-Control": "no-store" } });
});
