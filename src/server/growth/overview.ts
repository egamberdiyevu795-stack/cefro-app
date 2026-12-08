import "server-only";
import { and, count, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import { uzDayStart } from "@/domain/access";
import { getEnv } from "@/server/config/env";
import { getDb } from "@/server/db/client";
import { accessGrants, analyticsEvents, practiceSessions, speakingAttempts, users } from "@/server/db/schema";
import { spendSince } from "@/server/cost/ai-cost";
import { readStoredKillSwitch } from "@/server/cost/ai-cost";
import { INVITE_REWARD_ACTOR } from "./invites";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface Overview {
  newUsers: { today: number; week: number; allTime: number };
  /** Accounts that did something today: sent an answer or used the app (any recorded event). */
  activeToday: number;
  mocksToday: number;
  /** AI spend today (Tashkent day) against the daily limit, both in USD. */
  spend: { todayUsd: number; limitUsd: number; percent: number; killSwitch: boolean };
  invites: {
    /** Accounts that signed up through a personal invite link. */
    signedUp: number;
    /** Of them, accounts whose first answer was scored. */
    firstAnswers: number;
    /** Full mocks given automatically for invites. */
    mocksGiven: number;
  };
}

/** Registered accounts only. "This week" is the last 7 days including today (Tashkent days). */
export async function overview(now = new Date()): Promise<Overview> {
  const db = await getDb();
  const today = uzDayStart(now);
  const week = new Date(today.getTime() - 6 * DAY_MS);
  const registered = eq(users.kind, "registered");
  const since = (at: Date) => count(sql`case when ${users.createdAt} >= ${at.toISOString()} then 1 end`);
  const created = await db
    .select({ all: count(), today: since(today), week: since(week) })
    .from(users)
    .where(registered)
    .get();
  const todayIso = today.toISOString();
  const [answered, evented, mocks, spent, stored, invited, invitedScored, rewards] = await Promise.all([
    db.selectDistinct({ id: speakingAttempts.userId }).from(speakingAttempts).where(gte(speakingAttempts.createdAt, todayIso)).all(),
    db.selectDistinct({ id: analyticsEvents.userId }).from(analyticsEvents).where(and(isNotNull(analyticsEvents.userId), gte(analyticsEvents.occurredAt, todayIso))).all(),
    db.select({ n: count() }).from(practiceSessions).where(and(eq(practiceSessions.kind, "full_mock"), gte(practiceSessions.createdAt, todayIso))).get(),
    spendSince(today),
    readStoredKillSwitch(),
    db.select({ n: count() }).from(users).where(isNotNull(users.referredByUserId)).get(),
    db.select({ n: count() }).from(users).where(and(isNotNull(users.referredByUserId), isNotNull(users.firstScoredAt))).get(),
    db.select({ change: accessGrants.change }).from(accessGrants).where(eq(accessGrants.grantedBy, INVITE_REWARD_ACTOR)).all(),
  ]);
  // Active = a registered account with an answer or an event today (visitors and merged cookie identities are not counted).
  const ids = new Set<string>([...answered, ...evented].flatMap((r) => (r.id ? [r.id] : [])));
  let activeToday = 0;
  const list = [...ids];
  for (let i = 0; i < list.length; i += 500) {
    const rows = await db.select({ id: users.id }).from(users).where(and(registered, inArray(users.id, list.slice(i, i + 500)))).all();
    activeToday += rows.length;
  }
  const limitUsd = getEnv().DAILY_SPEND_LIMIT_USD;
  const mocksGiven = rewards.reduce((sum, r) => {
    try {
      return sum + ((JSON.parse(r.change) as { addMocks?: number }).addMocks ?? 0);
    } catch {
      return sum;
    }
  }, 0);
  return {
    newUsers: { today: created?.today ?? 0, week: created?.week ?? 0, allTime: created?.all ?? 0 },
    activeToday,
    mocksToday: mocks?.n ?? 0,
    spend: { todayUsd: spent, limitUsd, percent: limitUsd > 0 ? Math.min(100, Math.round((spent / limitUsd) * 100)) : 100, killSwitch: stored || getEnv().AI_KILL_SWITCH },
    invites: { signedUp: invited?.n ?? 0, firstAnswers: invitedScored?.n ?? 0, mocksGiven },
  };
}

