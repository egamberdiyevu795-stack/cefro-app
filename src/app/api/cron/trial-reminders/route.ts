import { getEnv } from "@/server/config/env";
import { isAuthorisedCron } from "@/server/cron-auth";
import { sendTrialReminders } from "@/server/telegram/trial-reminders";
import { errorResponse, withErrorHandling } from "@/server/http";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * "Your free trial ends" messages (vercel.json "crons": 03:05 UTC = 08:05 Tashkent; server/telegram/trial-reminders.ts).
 * Vercel Cron calls it with "Authorization: Bearer <CRON_SECRET>"; anything else is a 401 that sends nothing.
 */
export const GET = withErrorHandling(async (request: Request) => {
  if (!isAuthorisedCron(request.headers.get("authorization"), getEnv().CRON_SECRET)) {
    return errorResponse(401, "unauthorised", "Ruxsat yo’q.");
  }
  return Response.json(await sendTrialReminders(), { headers: { "Cache-Control": "no-store" } });
});
