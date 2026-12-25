import "server-only";
import { and, count, countDistinct, desc, eq, gte, inArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { applyAccessChange, MAX_AMOUNT, uzDayStart, type AccessChange, type AccessSettings } from "@/domain/access";
import { accessSummary, readAccessSettings, readUserAccess, type AccessSummary } from "@/server/access/access-store";
import { getEnv } from "@/server/config/env";
import { getDb } from "@/server/db/client";
import { accessGrants, aiCalls, authAccounts, practiceSessions, speakingAttempts, users } from "@/server/db/schema";
import { normaliseUserCode, userCodeOf } from "@/domain/credits";
import { readStoredKillSwitch, spendSince, topUsersByCost, uzMonthStart, type SpendUser } from "@/server/cost/ai-cost";
import { HttpError } from "@/server/errors";
import { newId } from "@/server/ids";
import { getCurrentUser } from "@/server/identity/current-user";

/*
 * The admin panel (/admin): the OWNER (ADMIN_EMAILS or OWNER_EMAILS) changes the free amounts, appoints access managers and gives access;
 * an ACCESS MANAGER (users.access_manager, set by the owner) gives mocks and practice to students. Nobody else sees it:
 * every page and route answers 404 to anyone else, so its address reveals nothing.
 */

export type AdminRole = "owner" | "manager";

export interface Admin {
  userId: string;
  email: string;
  role: AdminRole;
}

/** ADMIN_EMAILS and OWNER_EMAILS together: the accounts with the whole admin panel (spend, kill switch, credits, settings). */
export function adminEmails(): string[] {
  const env = getEnv();
  return [...new Set([...env.ADMIN_EMAILS, ...env.OWNER_EMAILS])];
}

export async function adminRoleOf(userId: string): Promise<AdminRole | null> {
  const row = await (await getDb())
    .select({ kind: users.kind, email: users.email, manager: users.accessManager })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  if (!row || row.kind !== "registered" || !row.email) return null;
  if (adminEmails().includes(row.email.toLowerCase())) return "owner";
  return row.manager ? "manager" : null;
}

/** The signed-in admin, or null for everyone else (a visitor, a student, a teacher who is not a manager). */
export async function findAdmin(): Promise<Admin | null> {
  const current = await getCurrentUser();
  if (current.kind !== "authenticated") return null;
  const role = await adminRoleOf(current.userId);
  return role ? { userId: current.userId, email: current.email, role } : null;
}

/** For the admin routes: the admin, or 404. */
export async function requireAdmin(role?: AdminRole): Promise<Admin> {
  const admin = await findAdmin();
  if (!admin || (role === "owner" && admin.role !== "owner")) throw new HttpError(404, "not_found", "Not found.");
  return admin;
}

export interface StudentRow {
  id: string;
  name: string | null;
  email: string;
  role: "student" | "teacher";
  joinedAt: string;
  accessManager: boolean;
  /** "AI-scored lesson 7" is on for this account (owner's switch). */
  lesson7Ai: boolean;
  owner: boolean;
  /** The 8-character code the student sends on Telegram (domain/credits.ts). */
  userCode: string;
  /** "@username" when the account signed in with Telegram (null: email only, or no public username). */
  telegram: string | null;
  summary: AccessSummary;
}

const SEARCH_LIMIT = 20;

/**
 * Accounts whose email or name contains `query` (case ignored), or whose user code is `query` (the 8 characters a student
 * sends on Telegram), newest first; an empty query lists the newest accounts.
 */
export async function searchStudents(query: string, now = new Date()): Promise<StudentRow[]> {
  const q = query.trim().toLowerCase().slice(0, 100);
  const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const code = normaliseUserCode(q);
  const match = q
    ? or(
        sql`lower(${users.email}) like ${pattern} escape '\\'`,
        sql`lower(coalesce(${users.telegramUsername}, '')) like ${pattern.replace(/^%@/, "%")} escape '\\'`,
        sql`lower(coalesce(${users.name}, '')) like ${pattern} escape '\\'`,
        code ? sql`lower(replace(${users.id}, '-', '')) like ${`${code}%`}` : undefined,
      )
    : undefined;
  const rows = await (await getDb())
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.kind, "registered"), match))
    .orderBy(desc(users.createdAt))
    .limit(SEARCH_LIMIT)
    .all();
  return studentRows(rows.map((r) => r.id), now);
}

/** The access managers (the owner's list). */
export async function listManagers(now = new Date()): Promise<StudentRow[]> {
  const rows = await (await getDb()).select({ id: users.id }).from(users).where(and(eq(users.kind, "registered"), eq(users.accessManager, true))).all();
  return studentRows(rows.map((r) => r.id), now);
}

/** The accounts with "AI-scored lesson 7" switched on (the owner's list). */
export async function listLesson7Ai(now = new Date()): Promise<StudentRow[]> {
  const rows = await (await getDb()).select({ id: users.id }).from(users).where(and(eq(users.kind, "registered"), eq(users.lesson7Ai, true))).orderBy(desc(users.createdAt)).all();
  return studentRows(rows.map((r) => r.id), now);
}

async function studentRows(ids: readonly string[], now: Date): Promise<StudentRow[]> {
  if (!ids.length) return [];
  const settings = await readAccessSettings();
  const owners = adminEmails();
  const rows = await (await getDb())
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, createdAt: users.createdAt, manager: users.accessManager, lesson7Ai: users.lesson7Ai, telegramId: users.telegramId, telegramUsername: users.telegramUsername })
    .from(users)
    .where(inArray(users.id, [...ids]))
    .all();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const out: StudentRow[] = [];
  for (const id of ids) {
    const r = byId.get(id);
    if (!r?.email) continue;
    out.push({
      id,
      name: r.name,
      email: r.email,
      role: r.role,
      joinedAt: r.createdAt.toISOString(),
      accessManager: r.manager,
      lesson7Ai: r.lesson7Ai,
      owner: owners.includes(r.email.toLowerCase()),
      userCode: userCodeOf(id),
      telegram: r.telegramUsername ? `@${r.telegramUsername}` : r.telegramId ? "Telegram" : null,
      summary: await accessSummary(id, now, settings),
    });
  }
  return out;
}

/**
 * One change to one account's access, logged. A manager may give mocks and practice, but not appoint managers. The
 * target must be a registered account (access is given to accounts, never to a browser).
 */
export async function changeAccess(admin: Admin, targetUserId: string, change: AccessChange, now = new Date()): Promise<StudentRow> {
  if (change.accessManager !== undefined && admin.role !== "owner") {
    throw new HttpError(403, "owner_only", "Only the owner can appoint access managers.");
  }
  if (change.lesson7Ai !== undefined && admin.role !== "owner") {
    throw new HttpError(403, "owner_only", "Only the owner can do this.");
  }
  const db = await getDb();
  const target = await db.select({ kind: users.kind }).from(users).where(eq(users.id, targetUserId)).get();
  if (!target || target.kind !== "registered") throw new HttpError(404, "user_not_found", "This account was not found.");
  const { mocksGranted, mocksUnlimited, practicePerDay, practiceUnlimited, retriesGranted, retriesUnlimited, partTestsGranted } = await readUserAccess(targetUserId);
  const current = { mocksGranted, mocksUnlimited, practicePerDay, practiceUnlimited, retriesGranted, retriesUnlimited, partTestsGranted };
  const next = applyAccessChange(current, change);
  await db
    .update(users)
    .set({
      mocksGranted: next.mocksGranted,
      mocksUnlimited: next.mocksUnlimited,
      practicePerDay: next.practicePerDay,
      practiceUnlimited: next.practiceUnlimited,
      retriesGranted: next.retriesGranted,
      retriesUnlimited: next.retriesUnlimited,
      partTests11: next.partTestsGranted["1.1"],
      partTests12: next.partTestsGranted["1.2"],
      partTests2: next.partTestsGranted["2"],
      partTests3: next.partTestsGranted["3"],
      ...(change.accessManager !== undefined ? { accessManager: change.accessManager } : {}),
      ...(change.lesson7Ai !== undefined ? { lesson7Ai: change.lesson7Ai } : {}),
    })
    .where(eq(users.id, targetUserId))
    .run();
  await db.insert(accessGrants).values({ id: newId(), userId: targetUserId, grantedBy: admin.userId, change: JSON.stringify(change), createdAt: now.toISOString() }).run();
  const [row] = await studentRows([targetUserId], now);
  return row!;
}

export interface GrantLine {
  id: string;
  at: string;
  to: string;
  by: string;
  change: AccessChange;
}

/** The latest changes, newest first, with the emails of both sides ("o’chirilgan" for an account that is gone). */
export async function recentGrants(limit = 30): Promise<GrantLine[]> {
  const target = alias(users, "target");
  const granter = alias(users, "granter");
  const rows = await (await getDb())
    .select({ id: accessGrants.id, at: accessGrants.createdAt, change: accessGrants.change, to: target.email, by: granter.email })
    .from(accessGrants)
    .leftJoin(target, eq(target.id, accessGrants.userId))
    .leftJoin(granter, eq(granter.id, accessGrants.grantedBy))
    .orderBy(desc(accessGrants.createdAt))
    .limit(limit)
    .all();
  return rows.map((r) => ({ id: r.id, at: r.at, to: r.to ?? "deleted account", by: r.by ?? "deleted account", change: safeChange(r.change) }));
}

function safeChange(raw: string): AccessChange {
  try {
    const value = JSON.parse(raw) as unknown;
    return value && typeof value === "object" ? (value as AccessChange) : {};
  } catch {
    return {};
  }
}

export interface UsageWindow {
  /** Scored answers sent (practice and mock parts): each one is a paid AI call. */
  answers: number;
  /** Of them, practice (not part of a mock). */
  practiceAnswers: number;
  mocksStarted: number;
  /** Different people (accounts and visitors) who sent an answer. */
  activeUsers: number;
  newAccounts: number;
}

/** Today (since midnight in Tashkent) and the last 7 days. */
export async function usageStats(now = new Date()): Promise<{ today: UsageWindow; week: UsageWindow }> {
  const today = uzDayStart(now);
  return { today: await usageSince(today), week: await usageSince(new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000)) };
}

async function usageSince(since: Date): Promise<UsageWindow> {
  const db = await getDb();
  const at = since.toISOString();
  const answers = await db
    .select({ n: count(), users: countDistinct(speakingAttempts.userId), practice: sql<number>`sum(case when ${practiceSessions.kind} = 'full_mock' then 0 else 1 end)` })
    .from(speakingAttempts)
    .leftJoin(practiceSessions, eq(practiceSessions.id, speakingAttempts.sessionId))
    .where(gte(speakingAttempts.createdAt, at))
    .get();
  const mocks = await db.select({ n: count() }).from(practiceSessions).where(and(eq(practiceSessions.kind, "full_mock"), gte(practiceSessions.createdAt, at))).get();
  const accounts = await db.select({ n: count() }).from(authAccounts).where(gte(authAccounts.createdAt, since)).get();
  return {
    answers: answers?.n ?? 0,
    practiceAnswers: Number(answers?.practice ?? 0),
    mocksStarted: mocks?.n ?? 0,
    activeUsers: answers?.users ?? 0,
    newAccounts: accounts?.n ?? 0,
  };
}

export type { AccessSettings };

/* ------------------------------------------------------------------------------------------------ cost and credits */

export interface SpendStats {
  todayUsd: number;
  monthUsd: number;
  limitUsd: number;
  /** Scorings today: evaluation calls (each scored answer is one, a regenerated draft included). */
  scoringsToday: number;
  /** The kill switch: the stored one (/admin) and the environment's (AI_KILL_SWITCH). */
  killSwitch: { stored: boolean; env: boolean };
  /** The 10 dearest accounts this month. */
  topUsers: (SpendUser & { userCode: string })[];
}

export async function spendStats(now = new Date()): Promise<SpendStats> {
  const today = uzDayStart(now);
  const month = uzMonthStart(now);
  const scorings = await (await getDb())
    .select({ n: count() })
    .from(aiCalls)
    .where(and(eq(aiCalls.kind, "evaluation"), gte(aiCalls.createdAt, today.toISOString())))
    .get();
  const [todayUsd, monthUsd, stored, top] = await Promise.all([spendSince(today), spendSince(month), readStoredKillSwitch(), topUsersByCost(month, 10)]);
  return {
    todayUsd,
    monthUsd,
    limitUsd: getEnv().DAILY_SPEND_LIMIT_USD,
    scoringsToday: scorings?.n ?? 0,
    killSwitch: { stored, env: getEnv().AI_KILL_SWITCH },
    topUsers: top.map((u) => ({ ...u, userCode: userCodeOf(u.userId) })),
  };
}

/**
 * Add mock credits to the account with this user code (domain/credits.ts: the first 8 characters of the id, which the
 * student sends on Telegram with the payment). ADMIN_EMAILS only. 404 when no account or more than one has the code.
 */
export async function addMocksByUserCode(admin: Admin, rawCode: unknown, rawMocks: unknown, now = new Date()): Promise<StudentRow> {
  if (admin.role !== "owner") throw new HttpError(403, "owner_only", "Only the owner can do this.");
  const code = normaliseUserCode(rawCode);
  if (!code) throw new HttpError(400, "invalid_user_code", "The user code is 8 letters or digits.");
  const mocks = typeof rawMocks === "number" ? rawMocks : Number(rawMocks);
  if (!Number.isInteger(mocks) || mocks === 0 || Math.abs(mocks) > MAX_AMOUNT) throw new HttpError(400, "invalid_amount", "Use a whole number from 1 to 1000 (negative to take back).");
  const matches = await (await getDb())
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.kind, "registered"), sql`lower(replace(${users.id}, '-', '')) like ${`${code}%`}`))
    .limit(2)
    .all();
  if (matches.length !== 1) throw new HttpError(404, "user_not_found", matches.length ? "More than one account has this code. Ask the student for their full email." : "No account has this code.");
  return changeAccess(admin, matches[0].id, { addMocks: mocks }, now);
}
