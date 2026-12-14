import "server-only";
import { and, eq, gte, isNotNull, lt, sql } from "drizzle-orm";
import { uzDayStart } from "@/domain/access";
import { morningReport, type MorningStats } from "@/domain/growth/morning-report";
import { parseProgress } from "@/domain/lessons/progress";
import { trialEndsAt } from "@/domain/plan";
import { getEnv } from "@/server/config/env";
import { getDb, type Db } from "@/server/db/client";
import { purchaseRequests, users } from "@/server/db/schema";
import { sendTelegramMessage } from "@/server/telegram/bot";
import { stoppedAfterIntroList } from "./overview";

const DAY_MS = 24 * 60 * 60 * 1000;
const UZ_OFFSET_MS = 5 * 60 * 60 * 1000;

/** The numbers for the report sent at `now` (about 08:00 Tashkent): "yesterday" is the Tashkent day before. */
export async function morningStats(now = new Date(), db?: Db): Promise<MorningStats> {
  const database = db ?? (await getDb());
  const today = uzDayStart(now);
  const yesterday = new Date(today.getTime() - DAY_MS);
  const weekday = new Date(yesterday.getTime() + UZ_OFFSET_MS).getUTCDay();
  const monday = new Date(yesterday.getTime() - ((weekday + 6) % 7) * DAY_MS);
  const rows = await database
    .select({ email: users.email, createdAt: users.createdAt, progress: users.lessonProgress, planUntil: users.planUntil, role: users.role })
    .from(users)
    .where(and(eq(users.kind, "registered"), sql`${users.mergedIntoUserId} is null`))
    .all();
  const real = rows.filter((r) => !/@example\.com$/i.test(r.email ?? "") && r.role === "student");
  const inRange = (t: number, from: Date, to: Date) => t >= from.getTime() && t < to.getTime();
  let studied = 0;
  let returned = 0;
  for (const r of real) {
    const done = Object.values(parseProgress(r.progress).done);
    if (!done.some((t) => inRange(t, yesterday, today))) continue;
    studied += 1;
    if (r.createdAt.getTime() < yesterday.getTime()) returned += 1;
  }
  const tomorrow = new Date(today.getTime() + DAY_MS);
  const trialEndsToday = real.filter((r) => {
    if (r.planUntil && Date.parse(r.planUntil) > now.getTime()) return false;
    return inRange(trialEndsAt(r.createdAt).getTime(), today, tomorrow);
  }).length;
  const payments = await database
    .select({ id: purchaseRequests.id })
    .from(purchaseRequests)
    .where(and(eq(purchaseRequests.kind, "purchase"), isNotNull(purchaseRequests.approvedAt), gte(purchaseRequests.approvedAt, yesterday.toISOString()), lt(purchaseRequests.approvedAt, today.toISOString())))
    .all();
  return {
    weekday,
    newYesterday: real.filter((r) => inRange(r.createdAt.getTime(), yesterday, today)).length,
    newThisWeek: real.filter((r) => inRange(r.createdAt.getTime(), monday, today)).length,
    studied,
    returned,
    trialEndsToday,
    paymentsYesterday: payments.length,
    stoppedAfterIntro: (await stoppedAfterIntroList(now)).length,
  };
}

/** The daily job: the report to TELEGRAM_ADMIN_CHAT_ID. Nothing without a bot or an admin chat. */
export async function sendMorningReport(now = new Date()): Promise<{ sent: boolean; skipped?: string }> {
  const env = getEnv();
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_ADMIN_CHAT_ID) return { sent: false, skipped: "no-bot" };
  const text = morningReport(await morningStats(now));
  return { sent: await sendTelegramMessage(env.TELEGRAM_BOT_TOKEN, env.TELEGRAM_ADMIN_CHAT_ID, text) };
}
