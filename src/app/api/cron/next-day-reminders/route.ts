import { getEnv } from "@/server/config/env";
import { isAuthorisedCron } from "@/server/cron-auth";
import { isGithubCron } from "@/server/github-cron-auth";
import { errorResponse, withErrorHandling } from "@/server/http";
import { sendNextDayReminders } from "@/server/telegram/next-day-reminders";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * The hourly next-day messages (server/telegram/next-day-reminders.ts). Called by .github/workflows/bot-hourly.yml with
 * GitHub's own signed token, or with "Authorization: Bearer <CRON_SECRET>"; anything else is a 401 that sends nothing.
 * Safe to call twice. → 200 `{ checked, sent, failed, backOff, skipped }` (counts only).
 */
export const GET = withErrorHandling(async (request: Request) => {
  const header = request.headers.get("authorization");
  if (!isAuthorisedCron(header, getEnv().CRON_SECRET) && !(await isGithubCron(header))) {
    return errorResponse(401, "unauthorised", "Ruxsat yo’q.");
  }
  return Response.json(await sendNextDayReminders(), { headers: { "Cache-Control": "no-store" } });
});
