import { getEnv } from "@/server/config/env";
import { isAuthorisedCron } from "@/server/cron-auth";
import { syncAllExamDates } from "@/server/analytics/exam-date-person";
import { sendMorningReport } from "@/server/growth/morning-report";
import { errorResponse, withErrorHandling } from "@/server/http";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * The owner's morning report (vercel.json "crons": 03:00 UTC = 08:00 Tashkent): yesterday's numbers against the week's goal,
 * sent by the bot to TELEGRAM_ADMIN_CHAT_ID (owner, 14 Dec). Vercel Cron calls it with "Authorization: Bearer <CRON_SECRET>";
 * anything else is a 401 that sends nothing. → 200 `{ sent, skipped? }`.
 */
export const GET = withErrorHandling(async (request: Request) => {
  if (!isAuthorisedCron(request.headers.get("authorization"), getEnv().CRON_SECRET)) {
    return errorResponse(401, "unauthorised", "Ruxsat yo’q.");
  }
  const report = await sendMorningReport();
  const examDatesSynced = await syncAllExamDates(); // exam date as a PostHog person property, for retention by exam date
  return Response.json({ ...report, examDatesSynced }, { headers: { "Cache-Control": "no-store" } });
});
