import "server-only";
import { and, count, eq, gte, inArray, isNotNull, notInArray, sql } from "drizzle-orm";
import { uzDayStart } from "@/domain/access";
import { getEnv } from "@/server/config/env";
import { getDb } from "@/server/db/client";
import { accessGrants, analyticsEvents, practiceSessions, speakingAttempts, users } from "@/server/db/schema";
import { spendSince } from "@/server/cost/ai-cost";
import { readStoredKillSwitch } from "@/server/cost/ai-cost";
import { INVITE_REWARD_ACTOR } from "./invites";
import { NEXT_DAY_SENT, REMINDER_EVENTS, REMINDER_SENT, REMINDERS_STOPPED, finishedALesson } from "@/server/telegram/reminders";
import { BROADCAST_SENT } from "@/server/telegram/broadcast";
import { FIRST_STEPS_DAYS, firstSteps, type FirstStepsColumn } from "@/domain/growth/first-steps";
import { parseProgress } from "@/domain/lessons/progress";
import { trialEndsAt } from "@/domain/plan";
import { stoppedAfterIntro, type StalledStudent } from "@/domain/growth/stalled";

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
    // The bot's reminder bookkeeping is not the student being active.
    db.selectDistinct({ id: analyticsEvents.userId }).from(analyticsEvents).where(and(isNotNull(analyticsEvents.userId), gte(analyticsEvents.occurredAt, todayIso), notInArray(analyticsEvents.name, [...REMINDER_EVENTS, BROADCAST_SENT]))).all(),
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


/**
 * Admin → Overview, "First steps" (owner): accounts that signed up in the last 30 days, before and since the 9 Dec release.
 * Test accounts (@example.com) and merged cookie identities are left out. Counts only.
 */
export async function firstStepsStats(now = new Date()): Promise<{ before: FirstStepsColumn; after: FirstStepsColumn }> {
  const db = await getDb();
  const since = new Date(now.getTime() - FIRST_STEPS_DAYS * DAY_MS).toISOString();
  const rows = await db
    .select({ id: users.id, email: users.email, createdAt: users.createdAt, telegramId: users.telegramId, intro: users.lessonIntroSeenAt, progress: users.lessonProgress })
    .from(users)
    .where(and(eq(users.kind, "registered"), sql`${users.mergedIntoUserId} is null`, gte(users.createdAt, new Date(since))))
    .all();
  const real = rows.filter((r) => !/@example\.com$/i.test(r.email ?? ""));
  const ids = real.map((r) => r.id);
  const mockers = new Set<string>();
  const answerers = new Set<string>();
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500);
    const [m, a] = await Promise.all([
      db.selectDistinct({ id: practiceSessions.userId }).from(practiceSessions).where(and(eq(practiceSessions.kind, "full_mock"), inArray(practiceSessions.userId, chunk))).all(),
      db.selectDistinct({ id: speakingAttempts.userId }).from(speakingAttempts).where(inArray(speakingAttempts.userId, chunk)).all(),
    ]);
    m.forEach((r) => mockers.add(r.id));
    a.forEach((r) => answerers.add(r.id));
  }
  return firstSteps(
    real.map((r) => {
      const progress = parseProgress(r.progress);
      const finished = Object.keys(progress.done).length > 0;
      return {
        createdAt: r.createdAt.toISOString(),
        telegram: Boolean(r.telegramId),
        openedLesson: Boolean(r.intro) || finished || Object.keys(progress.resume).length > 0,
        finishedLesson: finished,
        startedMock: mockers.has(r.id),
        sentAnswer: answerers.has(r.id),
      };
    }),
  );
}


export interface ReminderStats {
  /** Reminders the bot delivered in the last 7 days. */
  delivered: number;
  /** Reminders Telegram refused (the student never pressed Start in the bot, or blocked it). */
  notDelivered: number;
  /** Students who got at least one delivered reminder in the last 7 days. */
  students: number;
  /** Of them, students who finished a lesson after their first reminder. */
  finishedAfter: number;
  /** Students who sent /stop in the last 7 days. */
  stopped: number;
  /** When the bot last sent a reminder (ISO), or null. A day with nobody due sends nothing and leaves no trace. */
  lastSentAt: string | null;
}

/**
 * Admin → Overview, "Telegram reminders" (owner, 12 Dec): did the 18:00 job send anything, and did students come back to
 * a lesson after it. Read from the reminder rows the job already writes (server/telegram/reminders.ts).
 */
export async function reminderStats(now = new Date()): Promise<ReminderStats> {
  const db = await getDb();
  const since = new Date(now.getTime() - 7 * DAY_MS).toISOString();
  const rows = await db
    .select({ userId: analyticsEvents.userId, name: analyticsEvents.name, properties: analyticsEvents.properties, occurredAt: analyticsEvents.occurredAt })
    .from(analyticsEvents)
    .where(and(inArray(analyticsEvents.name, [REMINDER_SENT, NEXT_DAY_SENT, REMINDERS_STOPPED]), gte(analyticsEvents.occurredAt, since)))
    .all();
  const sent = rows.filter((r) => r.name === REMINDER_SENT || r.name === NEXT_DAY_SENT);
  const ok = (r: (typeof rows)[number]) => (r.properties as { ok?: boolean } | null)?.ok !== false;
  const firstDelivered = new Map<string, number>();
  for (const r of sent) {
    if (!r.userId || !ok(r)) continue;
    const at = new Date(r.occurredAt).getTime();
    const seen = firstDelivered.get(r.userId);
    if (seen === undefined || at < seen) firstDelivered.set(r.userId, at);
  }
  let finishedAfter = 0;
  const ids = [...firstDelivered.keys()];
  for (let i = 0; i < ids.length; i += 500) {
    const people = await db.select({ id: users.id, progress: users.lessonProgress }).from(users).where(inArray(users.id, ids.slice(i, i + 500))).all();
    for (const p of people) {
      const at = firstDelivered.get(p.id) ?? Infinity;
      if (!finishedALesson(p.progress)) continue;
      const done = parseProgress(p.progress).done;
      if (Object.values(done).some((t) => t >= at)) finishedAfter += 1;
    }
  }
  const lastSentAt = sent.reduce<string | null>((latest, r) => (latest === null || r.occurredAt > latest ? r.occurredAt : latest), null);
  return {
    delivered: sent.filter(ok).length,
    notDelivered: sent.filter((r) => !ok(r)).length,
    students: firstDelivered.size,
    finishedAfter,
    stopped: new Set(rows.filter((r) => r.name === REMINDERS_STOPPED).map((r) => r.userId)).size,
    lastSentAt,
  };
}

/** Admin → Students: real accounts (last 30 days) that finished the speaking intro and no lesson after it (owner, 14 Dec). */
export async function stoppedAfterIntroList(now = new Date()): Promise<StalledStudent[]> {
  const db = await getDb();
  const since = new Date(now.getTime() - FIRST_STEPS_DAYS * DAY_MS);
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      telegramId: users.telegramId,
      telegramUsername: users.telegramUsername,
      createdAt: users.createdAt,
      examDate: users.examDate,
      progress: users.lessonProgress,
    })
    .from(users)
    .where(and(eq(users.kind, "registered"), sql`${users.mergedIntoUserId} is null`, gte(users.createdAt, since), isNotNull(users.lessonProgress)))
    .all();
  return stoppedAfterIntro(
    rows
      .filter((r) => !/@example\.com$/i.test(r.email ?? ""))
      .map((r) => ({ ...r, createdAt: r.createdAt.toISOString(), progress: parseProgress(r.progress) })),
    now,
  );
}

export interface ExamDateStats {
  /** Real students (registered, last 30 days) by their exam date against their own trial end. */
  beforeTrialEnds: number;
  afterTrialEnds: number;
  passed: number;
  noDate: number;
  /** Exam dates by month ("2026-12": 14), soonest first. */
  byMonth: [string, number][];
}

/** Admin → Overview "Exam dates" (owner, 15 Dec: how many exams come before the trial ends, and after). */
export async function examDateStats(now = new Date()): Promise<ExamDateStats> {
  const db = await getDb();
  const since = new Date(now.getTime() - FIRST_STEPS_DAYS * DAY_MS);
  const rows = await db
    .select({ email: users.email, createdAt: users.createdAt, examDate: users.examDate, role: users.role })
    .from(users)
    .where(and(eq(users.kind, "registered"), sql`${users.mergedIntoUserId} is null`, gte(users.createdAt, since)))
    .all();
  const today = new Date(now.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const stats: ExamDateStats = { beforeTrialEnds: 0, afterTrialEnds: 0, passed: 0, noDate: 0, byMonth: [] };
  const months = new Map<string, number>();
  for (const r of rows) {
    if (/@example\.com$/i.test(r.email ?? "") || r.role !== "student") continue;
    if (!r.examDate || !/^\d{4}-\d{2}-\d{2}$/.test(r.examDate)) {
      stats.noDate += 1;
      continue;
    }
    if (r.examDate < today) stats.passed += 1;
    else if (r.examDate < new Date(trialEndsAt(r.createdAt).getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10)) stats.beforeTrialEnds += 1;
    else stats.afterTrialEnds += 1;
    if (r.examDate >= today) months.set(r.examDate.slice(0, 7), (months.get(r.examDate.slice(0, 7)) ?? 0) + 1);
  }
  stats.byMonth = [...months.entries()].sort(([a], [b]) => a.localeCompare(b));
  return stats;
}
