import "server-only";
import { and, count, eq, gte, isNull, ne, or, sql } from "drizzle-orm";
import {
  mocksLeft,
  NO_EXTRA_ACCESS,
  partTestsLeft,
  planChecksLeft,
  perPart,
  practiceLeftForPart,
  practiceLeftToday,
  practicePerDay,
  settingsFromRows,
  SETTING_KEYS,
  uzDayStart,
  type AccessSettings,
  type Left,
  type PerPart,
  type PracticeUsed,
  type UserAccess,
} from "@/domain/access";
import { getAnySpeakingTask } from "@/content/speaking";
import { EXAM_PART_IDS, examPartOf, type ExamPartId } from "@/domain/speaking/exam-part";
import { RECORDING_LOCKED_MESSAGE, type AccessLock } from "@/domain/consent";
import { COST_COPY, CREDITS_COPY } from "@/content/copy/uz";
import { isMockRetry, planRetry, retriesLeft, retryNote, type PaidWith, type RetryPlan } from "@/domain/credits";
import { assertAiAvailable, assertSignedInForScoring, killSwitchOn, scoringNeedsAccount, spendToday } from "@/server/cost/ai-cost";
import { getEnv } from "@/server/config/env";
import { getDb } from "@/server/db/client";
import { appSettings, practiceSessions, speakingAttempts, users } from "@/server/db/schema";
import { HttpError } from "@/server/errors";
import { earnedMocks } from "@/domain/plan";
import { newStudentMocks } from "@/domain/access";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";

/*
 * Access limits (domain/access.ts): the free amounts from `app_settings`, each account's own access from `users`, and the
 * counts of what it used. Enforced when a mock is started and when a practice answer is sent (before anything is stored
 * or any provider is called), and shown on the locked screen before the student starts.
 */

let override: boolean | undefined;

/** Whether the limits apply (ACCESS_LIMITS; unset: on in Vercel Production only). */
export function accessLimitsOn(): boolean {
  if (override !== undefined) return override;
  const env = getEnv();
  return env.ACCESS_LIMITS ? env.ACCESS_LIMITS === "on" : env.VERCEL_ENV === "production";
}

/** Test seam: force the switch (undefined: back to the environment). Never called by app code. */
export function setAccessLimitsForTesting(value: boolean | undefined): void {
  override = value;
}

/**
 * The daily plan in mock mode (`?mock=1`): `reja=1` on, `reja=0` off, else as the deployment's default. The browser
 * tests run with `DAY_PLAN=off` (playwright.config.ts) so the pages they check stay the old ones; e2e/day-plan.spec.ts
 * turns it on with `reja=1`.
 */
export function dayPlanInMock(reja: string | string[] | undefined): boolean {
  const v = Array.isArray(reja) ? reja[0] : reja;
  return v === "1" ? true : v === "0" ? false : process.env.DAY_PLAN !== "off";
}

/** The daily plan switch (Admin → New users); off if the settings cannot be read, so a broken read shows the old pages. */
export async function dayPlanOn(): Promise<boolean> {
  if (process.env.DAY_PLAN === "off") return false;
  try {
    return (await readAccessSettings()).dayPlan;
  } catch {
    return false;
  }
}

export async function readAccessSettings(): Promise<AccessSettings> {
  return settingsFromRows(await (await getDb()).select({ key: appSettings.key, value: appSettings.value }).from(appSettings).all());
}

/** Owner only (checked by the caller). Saves every key, so the stored values are exactly what the owner saw. */
export async function saveAccessSettings(byUserId: string, settings: AccessSettings, now = new Date()): Promise<void> {
  const db = await getDb();
  const at = now.toISOString();
  const rows: [string, string][] = [
    [SETTING_KEYS.freeMocks, String(settings.freeMocks)],
    ...EXAM_PART_IDS.map((part): [string, string] => [SETTING_KEYS.freePracticeByPart[part], String(settings.freePracticeByPart[part])]),
    [SETTING_KEYS.freeRetries, String(settings.freeRetries)],
    [SETTING_KEYS.inviteEvery, String(settings.inviteEvery)],
    [SETTING_KEYS.supportTelegram, settings.supportTelegram],
    [SETTING_KEYS.newStudentFreeMockFrom, settings.newStudentFreeMockFrom ?? ""],
    [SETTING_KEYS.dayPlan, settings.dayPlan ? "1" : "0"],
  ];
  for (const [key, value] of rows) {
    await db
      .insert(appSettings)
      .values({ key, value, updatedBy: byUserId, updatedAt: at })
      .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedBy: byUserId, updatedAt: at } })
      .run();
  }
}

export async function readUserAccess(
  userId: string,
): Promise<UserAccess & { kind: "anonymous" | "registered"; mocksConverted: number; lesson8FreeUsedAt: string | null; telegramId: string | null; createdAt: Date | null; plan: { until: Date | null; checks: number; from: string | null } }> {
  const row = await (await getDb())
    .select({
      kind: users.kind,
      mocksGranted: users.mocksGranted,
      mocksUnlimited: users.mocksUnlimited,
      practicePerDay: users.practicePerDay,
      practiceUnlimited: users.practiceUnlimited,
      retriesGranted: users.retriesGranted,
      retriesUnlimited: users.retriesUnlimited,
      partTests11: users.partTests11,
      partTests12: users.partTests12,
      partTests2: users.partTests2,
      partTests3: users.partTests3,
      mocksConverted: users.mocksConverted,
      lesson8FreeUsedAt: users.lesson8FreeUsedAt,
      telegramId: users.telegramId,
      createdAt: users.createdAt,
      planUntil: users.planUntil,
      planChecks: users.planChecks,
      planChecksFrom: users.planChecksFrom,
    })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  if (!row) return { kind: "anonymous", ...NO_EXTRA_ACCESS, mocksConverted: 0, lesson8FreeUsedAt: null, telegramId: null, createdAt: null, plan: { until: null, checks: 0, from: null } };
  const { partTests11, partTests12, partTests2, partTests3, planUntil, planChecks, planChecksFrom, ...rest } = row;
  const until = planUntil ? new Date(planUntil) : null;
  return { ...rest, plan: { until: until && !Number.isNaN(until.getTime()) ? until : null, checks: planChecks, from: planChecksFrom }, partTestsGranted: { "1.1": partTests11, "1.2": partTests12, "2": partTests2, "3": partTests3 } };
}

/**
 * Full mocks this account started. `own` (the default): home mocks only, which use the mock balance; a teacher's class
 * mock does not (it spends the daily AI budget only). `all`: class mocks too (each started mock gives one free retry).
 */
export async function countStartedMocks(userId: string, which: "own" | "all" = "own"): Promise<number> {
  const row = await (await getDb())
    .select({ n: count() })
    .from(practiceSessions)
    .where(
      and(eq(practiceSessions.userId, userId), eq(practiceSessions.kind, "full_mock"), which === "own" ? isNull(practiceSessions.classMockId) : undefined),
    )
    .get();
  return row?.n ?? 0;
}

/** Scorings this account paid with a retry (domain/credits.ts). */
export async function countRetriesUsed(userId: string): Promise<number> {
  const row = await (await getDb())
    .select({ n: count() })
    .from(speakingAttempts)
    .where(and(eq(speakingAttempts.userId, userId), eq(speakingAttempts.paidWith, "retry")))
    .get();
  return row?.n ?? 0;
}

/** Single-part tests given on /admin that this account used, by part. A failed scoring gives the test back. */
export async function countPartTestsUsed(userId: string): Promise<PerPart<number>> {
  const rows = await (await getDb())
    .select({ taskId: speakingAttempts.taskId })
    .from(speakingAttempts)
    .where(and(eq(speakingAttempts.userId, userId), eq(speakingAttempts.paidWith, "part_test"), ne(speakingAttempts.status, "failed")))
    .all();
  const used = perPart(() => 0);
  for (const { taskId } of rows) {
    const task = getAnySpeakingTask(taskId);
    const part = task ? examPartOf(task) : null;
    if (part) used[part] += 1;
  }
  return used;
}

/** The running subscription's AI checks this account used. A failed scoring gives the check back. */
export async function countPlanChecksUsed(userId: string, from: string | null): Promise<number> {
  if (!from) return 0;
  const row = await (await getDb())
    .select({ n: count() })
    .from(speakingAttempts)
    .where(and(eq(speakingAttempts.userId, userId), eq(speakingAttempts.paidWith, "plan"), gte(speakingAttempts.createdAt, from), ne(speakingAttempts.status, "failed")))
    .get();
  return row?.n ?? 0;
}

/**
 * Practice answers (not part of a mock) this user sent since midnight in Tashkent, in all and for each part. A mock
 * retry and the free lesson 8 / lesson 7 tests are paid otherwise and do not count.
 */
export async function countPracticeToday(userId: string, now = new Date()): Promise<PracticeUsed> {
  const rows = await (await getDb())
    .select({ taskId: speakingAttempts.taskId })
    .from(speakingAttempts)
    .leftJoin(practiceSessions, eq(practiceSessions.id, speakingAttempts.sessionId))
    .where(
      and(
        eq(speakingAttempts.userId, userId),
        gte(speakingAttempts.createdAt, uzDayStart(now).toISOString()),
        or(isNull(practiceSessions.kind), ne(practiceSessions.kind, "full_mock")),
        or(isNull(speakingAttempts.paidWith), eq(speakingAttempts.paidWith, "practice")),
      ),
    )
    .all();
  const byPart = perPart(() => 0);
  for (const { taskId } of rows) {
    const task = getAnySpeakingTask(taskId);
    const part = task ? examPartOf(task) : null;
    if (part) byPart[part] += 1;
  }
  return { total: rows.length, byPart };
}

export interface AccessSummary {
  /** False: nobody is limited (ACCESS_LIMITS off); the numbers are still worked out for the admin panel. */
  limited: boolean;
  registered: boolean;
  mocksLeft: Left;
  mocksStarted: number;
  /** A day's answers for any part together (the free per-part numbers added up). */
  practicePerDay: Left;
  practiceToday: number;
  /** Left today for any part together. */
  practiceLeft: Left;
  /** Left today for each part (the free number of that part, or the account's own total). */
  practiceLeftByPart: PerPart<Left>;
  /** Single-part tests given on /admin and not used yet, for each part (used after the daily ones). */
  partTestsLeft: PerPart<number>;
  /** The subscription (owner, 27 Dec): until when it runs (null: none running), and its AI checks left for any part. */
  planUntil: Date | null;
  planChecksLeft: number;
  /** Retries left for "Shu maqsad bilan qayta urinish" on a mock answer (domain/credits.ts). */
  retriesLeft: Left;
  /** Scorings paid with a retry, ever. */
  retriesUsed: number;
  mocksConverted: number;
  /** The free lesson 8 Part 2 scoring is still unused. */
  lesson8Free: boolean;
  /** Telegram login is on and this account has not signed in with Telegram: no free allowances until it does. */
  telegramNeeded: boolean;
  /** The free practice answers a day of each part from the settings, before the Telegram rule takes them away (domain/part-offer.ts). */
  freePracticeByPart: PerPart<number>;
  /** The free mock for finishing every lesson of a part, counted in `mocksLeft` (0 or 1). */
  earnedMocks: number;
  access: UserAccess;
}

/**
 * "Telegram orqali kirish" (8 Dec): while TELEGRAM_LOGIN is on, the free allowances (free mocks, free practice a day, free
 * retries) go only to accounts that signed in with Telegram, so one person cannot collect them with many emails. Accounts
 * made before TELEGRAM_REQUIRED_FROM keep theirs. Anything the admin gave by hand (and invite rewards) is never affected.
 */
export const TELEGRAM_REQUIRED_FROM = "2026-12-10T00:00:00.000Z";

export function needsTelegram(account: { telegramId: string | null; createdAt: Date | null }): boolean {
  if (getEnv().TELEGRAM_LOGIN !== "on" || !getEnv().TELEGRAM_BOT_TOKEN) return false;
  if (account.telegramId) return false;
  return !account.createdAt || account.createdAt.toISOString() >= TELEGRAM_REQUIRED_FROM;
}

const NO_FREE = { freeMocks: 0, freePracticeByPart: perPart(() => 0), freeRetries: 0 } as const;

export async function accessSummary(userId: string, now = new Date(), settings?: AccessSettings): Promise<AccessSummary> {
  const base = settings ?? (await readAccessSettings());
  const { kind, mocksConverted, lesson8FreeUsedAt, telegramId, createdAt, plan, ...access } = await readUserAccess(userId);
  const telegramNeeded = kind === "registered" && needsTelegram({ telegramId, createdAt });
  const s: AccessSettings = telegramNeeded ? { ...base, ...NO_FREE } : base;
  const [mocksStarted, allMocks, retriesUsed, practiceToday, progress, partTestsUsed, planUsed] = await Promise.all([
    countStartedMocks(userId, "own"),
    countStartedMocks(userId, "all"),
    countRetriesUsed(userId),
    countPracticeToday(userId, now),
    readLessonProgress(userId),
    countPartTestsUsed(userId),
    countPlanChecksUsed(userId, plan.checks > 0 ? plan.from : null),
  ]);
  // The free mock for finishing every lesson of one part (owner, 11 Dec): a free allowance, so like the others it needs
  // the Telegram sign-in while that rule is on, and only a registered account gets it.
  // The new-student free mock (owner switch, off until the lessons are fixed): the same rules as every free allowance.
  const welcome = kind === "registered" && !telegramNeeded ? newStudentMocks(base, createdAt) : 0;
  const earned = kind === "registered" && !telegramNeeded ? earnedMocks(progress.done) + welcome : 0;
  return {
    limited: accessLimitsOn(),
    registered: kind === "registered",
    mocksLeft: mocksLeft(s, access, mocksStarted, mocksConverted, earned),
    earnedMocks: earned,
    mocksStarted,
    practicePerDay: practicePerDay(s, access),
    practiceToday: practiceToday.total,
    practiceLeft: practiceLeftToday(s, access, practiceToday),
    practiceLeftByPart: perPart((part) => practiceLeftForPart(s, access, practiceToday, part)),
    // Given by the owner to this account, so not a free allowance: the Telegram rule does not take them away.
    partTestsLeft: partTestsLeft(access, partTestsUsed),
    // Paid for, so the Telegram rule does not take them away either.
    planUntil: plan.until && plan.until.getTime() > now.getTime() ? plan.until : null,
    planChecksLeft: planChecksLeft(plan, planUsed, now),
    retriesLeft: retriesLeft(
      { mocksStarted: allMocks, mocksConverted, retriesUsed, retriesGranted: access.retriesGranted + s.freeRetries },
      access.mocksUnlimited || access.retriesUnlimited,
    ),
    retriesUsed,
    mocksConverted,
    lesson8Free: lesson8FreeUsedAt === null,
    telegramNeeded,
    freePracticeByPart: base.freePracticeByPart,
    access,
  };
}

/**
 * Cost control first (always on): no account, the kill switch, today's budget. Shown before the student records; the
 * upload route refuses again on the server (server/cost/ai-cost.ts).
 */
export async function costLockFor(userId: string | null, now = new Date()): Promise<AccessLock | null> {
  if (await scoringNeedsAccount(userId)) return "scoring_needs_account";
  if (await killSwitchOn()) return "ai_paused";
  if ((await spendToday(now)) >= getEnv().DAILY_SPEND_LIMIT_USD) return "budget_reached";
  return null;
}

/**
 * The lock for a new mock or a new practice answer of `part`, or null when the user may go on. Credits off: only cost
 * control.
 */
export async function accessLockFor(userId: string | null, what: "mock" | { practice: ExamPartId }, now = new Date()): Promise<AccessLock | null> {
  const cost = await costLockFor(userId, now);
  if (cost) return cost;
  if (!accessLimitsOn()) return null;
  if (!userId) return what === "mock" ? "mock_needs_account" : null;
  const summary = await accessSummary(userId, now);
  if (what === "mock") {
    if (summary.mocksLeft === "unlimited") return null;
    if (!summary.registered) return "mock_needs_account";
    if (summary.mocksLeft > 0) return null;
    return summary.telegramNeeded ? "telegram_needed" : "no_mocks";
  }
  if (summary.practiceLeftByPart[what.practice] !== 0) return null;
  if (summary.partTestsLeft[what.practice] > 0 || summary.planChecksLeft > 0) return null;
  return summary.telegramNeeded ? "telegram_needed" : "practice_limit";
}

const MOCK_MESSAGES: Record<"no_mocks" | "mock_needs_account", string> = {
  no_mocks: CREDITS_COPY.noMocks,
  mock_needs_account: CREDITS_COPY.mockNeedsAccount,
};

/**
 * Before a NEW mock is created (a mock in progress is resumed without this): an account, the AI not paused and under
 * today's budget, and (credits on) 1 mock credit. A teacher's class mock needs no credit of the student's: it spends the
 * daily budget only. 403 `mock_access_needed` / `account_required`, 503 `ai_paused` / `daily_budget_reached`.
 */
export async function assertCanStartMock(userId: string, now = new Date(), options: { classMock?: boolean } = {}): Promise<void> {
  await assertSignedInForScoring(userId);
  await assertAiAvailable(now);
  if (options.classMock) return;
  const lock = await accessLockFor(userId, "mock", now);
  if (lock === "no_mocks") throw new HttpError(403, "mock_access_needed", MOCK_MESSAGES.no_mocks);
  if (lock === "mock_needs_account") throw new HttpError(403, "account_required", MOCK_MESSAGES.mock_needs_account);
  if (lock === "telegram_needed") throw new HttpError(403, "telegram_needed", COST_COPY.telegramNeeded);
}

/** Before a practice answer (not part of a mock) of `part` is stored. 429 `practice_allowance_reached`. */
export async function assertPracticeAllowance(userId: string, part: ExamPartId, now = new Date()): Promise<void> {
  const lock = await accessLockFor(userId, { practice: part }, now);
  if (lock === "telegram_needed") throw new HttpError(403, "telegram_needed", COST_COPY.telegramNeeded);
  if (lock === "practice_limit") {
    throw new HttpError(
      429,
      "practice_allowance_reached",
      RECORDING_LOCKED_MESSAGE.practice_limit,
      secondsToTomorrow(now),
    );
  }
}

function secondsToTomorrow(now: Date): number {
  return Math.max(60, Math.ceil((uzDayStart(now).getTime() + 24 * 60 * 60 * 1000 - now.getTime()) / 1000));
}


/**
 * How one scoring is paid (domain/credits.ts), decided before anything is stored, and refused when it cannot be:
 *
 *   - a part of a full mock: "mock" (the mock credit was used when the mock started);
 *   - a retry of a mock answer: "retry" (1 retry; none left → 1 mock credit becomes 4 retries; neither → 402 `no_retries`);
 *   - the lesson 8 Part 2 retest, the first time: "lesson8" (free once per account);
 *   - the Part 1.2 lesson 7 test, the first time, once the Part 1.2 lessons are finished: "lesson7" (free once per account);
 *   - no daily answer of that part left, but a single-part test given on /admin for it: "part_test";
 *   - neither, but the subscription has AI checks left: "plan" (owner, 27 Dec);
 *   - anything else: "practice" (the daily allowance, 429 `practice_allowance_reached`).
 *
 * Credits off (ACCESS_LIMITS): the same answer, nothing refused, and no mock credit converted.
 */
export interface ScoringCharge {
  paidWith: PaidWith;
  retryPlan: RetryPlan | null;
}

export async function chargeForScoring(
  input: { userId: string; part: ExamPartId; mockSession: boolean; previousPaidWith: PaidWith | null | undefined; lesson8: boolean; lesson7Free?: boolean },
  now = new Date(),
): Promise<ScoringCharge> {
  if (input.mockSession) return { paidWith: "mock", retryPlan: null };
  if (input.previousPaidWith !== undefined && isMockRetry(input.previousPaidWith)) {
    if (!accessLimitsOn()) return { paidWith: "retry", retryPlan: "use_retry" };
    const summary = await accessSummary(input.userId, now);
    const plan = planRetry(summary.retriesLeft, summary.mocksLeft);
    if (plan === "none") throw new HttpError(402, "no_retries", CREDITS_COPY.noRetries);
    return { paidWith: "retry", retryPlan: plan };
  }
  if (input.lesson8) {
    const { lesson8FreeUsedAt } = await readUserAccess(input.userId);
    if (lesson8FreeUsedAt === null) return { paidWith: "lesson8", retryPlan: null };
  }
  // The Part 1.2 lesson 7 test: the caller found it free (once per account, lessons finished: server/access/lesson7.ts).
  // After that it is an ordinary practice answer, paid with the daily allowance.
  if (input.lesson7Free) return { paidWith: "lesson7", retryPlan: null };
  // The daily free answers of that part first, then a single-part test the owner gave for that part (owner, 26 Dec).
  if (accessLimitsOn()) {
    const summary = await accessSummary(input.userId, now);
    if (summary.practiceLeftByPart[input.part] === 0 && summary.partTestsLeft[input.part] > 0) return { paidWith: "part_test", retryPlan: null };
    if (summary.practiceLeftByPart[input.part] === 0 && summary.planChecksLeft > 0) return { paidWith: "plan", retryPlan: null };
  }
  await assertPracticeAllowance(input.userId, input.part, now);
  return { paidWith: "practice", retryPlan: null };
}

/** After the attempt row exists: a converted mock credit is counted, the lesson 8 free scoring is marked used. */
export async function settleCharge(userId: string, charge: ScoringCharge, now = new Date()): Promise<void> {
  const db = await getDb();
  if (charge.retryPlan === "convert_mock" && accessLimitsOn()) {
    await db.update(users).set({ mocksConverted: sql`${users.mocksConverted} + 1` }).where(eq(users.id, userId)).run();
  }
  if (charge.paidWith === "lesson8") {
    await db.update(users).set({ lesson8FreeUsedAt: now.toISOString() }).where(and(eq(users.id, userId), isNull(users.lesson8FreeUsedAt))).run();
  }
}

/** What the retry button shows (unlimited without credits: nothing is counted then). */
export async function retryBalanceFor(userId: string, now = new Date()): Promise<{ retriesLeft: Left; mocksLeft: Left }> {
  if (!accessLimitsOn()) return { retriesLeft: "unlimited", mocksLeft: "unlimited" };
  const summary = await accessSummary(userId, now);
  return { retriesLeft: summary.retriesLeft, mocksLeft: summary.mocksLeft };
}

/** The grey note next to "Shu maqsad bilan qayta urinish" on a mock answer; null when nothing is counted (credits off, unlimited). */
export async function retryNoteFor(userId: string, now = new Date()): Promise<string | null> {
  const { retriesLeft: retries, mocksLeft: mocks } = await retryBalanceFor(userId, now);
  const note = retryNote(retries, mocks);
  if (note.kind === "left") return CREDITS_COPY.retriesLeft(note.n);
  if (note.kind === "converts") return CREDITS_COPY.retryConverts;
  if (note.kind === "none") return CREDITS_COPY.retryNone;
  return null;
}

/** Under "Qayta topshirish" on a practice answer: today's free checks of that part; null when none is left or nothing is counted. */
export async function practiceNoteFor(userId: string, part: ExamPartId, now = new Date()): Promise<string | null> {
  if (!accessLimitsOn()) return null;
  const left = (await accessSummary(userId, now)).practiceLeftByPart[part];
  return typeof left === "number" && left > 0 ? CREDITS_COPY.checksLeftToday(left) : null;
}

/** Is "AI-scored lesson 7" on for this account (the owner's switch on /admin)? Off for visitors and when unsure. */
export async function lesson7AiOn(userId: string | null): Promise<boolean> {
  if (!userId) return false;
  const row = await (await getDb()).select({ on: users.lesson7Ai }).from(users).where(eq(users.id, userId)).get();
  return row?.on ?? false;
}
