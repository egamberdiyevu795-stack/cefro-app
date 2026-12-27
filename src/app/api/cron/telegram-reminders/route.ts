import { getEnv } from "@/server/config/env";
import { isAuthorisedCron } from "@/server/cron-auth";
import { errorResponse, withErrorHandling } from "@/server/http";
import { sendNextDayReminders } from "@/server/telegram/next-day-reminders";
import { sendDueReminders } from "@/server/telegram/reminders";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * The daily lesson-reminder job (vercel.json "crons": 13:00 UTC = 18:00 Tashkent). Vercel Cron calls it on production only,
 * with "Authorization: Bearer <CRON_SECRET>"; anything else is a 401 that sends nothing. Safe to call twice: each student gets
 * each of the 2 messages at most once (server/telegram/reminders.ts). → 200 `{ checked, sent, failed, skipped, nextDay }`.
 * It also runs the next-day messages, in case GitHub's hourly calls (/api/cron/next-day-reminders) did not arrive.
 */
export const GET = withErrorHandling(async (request: Request) => {
  if (!isAuthorisedCron(request.headers.get("authorization"), getEnv().CRON_SECRET)) {
    return errorResponse(401, "unauthorised", "Ruxsat yo’q.");
  }
  const summary = await sendDueReminders();
  const nextDay = await sendNextDayReminders();
  return Response.json({ ...summary, nextDay }, { headers: { "Cache-Control": "no-store" } });
});
