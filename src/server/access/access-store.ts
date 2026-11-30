import "server-only";
import { and, count, eq, gte, isNotNull, isNull, ne, or } from "drizzle-orm";
import {
  mocksLeft,
  NO_EXTRA_ACCESS,
  practiceLeftToday,
  practicePerDay,
  retriesLeft,
  settingsFromRows,
  SETTING_KEYS,
  uzDayStart,
  type AccessSettings,
  type Left,
  type UserAccess,
} from "@/domain/access";
import { RECORDING_LOCKED_MESSAGE, type AccessLock } from "@/domain/consent";
import { getEnv } from "@/server/config/env";
import { getDb } from "@/server/db/client";
import { appSettings, practiceSessions, speakingAttempts, users } from "@/server/db/schema";
import { HttpError } from "@/server/errors";

/*
 * Access limits (domain/access.ts): the free amounts from `app_settings`, each account's own access from `users`, and the
 * counts of what it used. Enforced when a mock is started, when a practice answer is sent and when a retry is sent
 * (before anything is stored or any provider is called), and shown on the locked screen before the student starts.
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

export async function readAccessSettings(): Promise<AccessSettings> {
  return settingsFromRows(await (await getDb()).select({ key: appSettings.key, value: appSettings.value }).from(appSettings).all());
}

/** Owner only (checked by the caller). Saves every key, so the stored values are exactly what the owner saw. */
export async function saveAccessSettings(byUserId: string, settings: AccessSettings, now = new Date()): Promise<void> {
  const db = await getDb();
  const at = now.toISOString();
  const rows: [string, string][] = [
    [SETTING_KEYS.freeMocks, String(settings.freeMocks)],
    [SETTING_KEYS.freePracticePerDay, String(settings.freePracticePerDay)],
    [SETTING_KEYS.supportTelegram, settings.supportTelegram],
    [SETTING_KEYS.freeRetries, String(settings.freeRetries)],
    [SETTING_KEYS.retriesPerMock, String(settings.retriesPerMock)],
  ];
  for (const [key, value] of rows) {
    await db
      .insert(appSettings)
      .values({ key, value, updatedBy: byUserId, updatedAt: at })
      .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedBy: byUserId, updatedAt: at } })
      .run();
  }
}

export async function readUserAccess(userId: string): Promise<UserAccess & { kind: "anonymous" | "registered" }> {
  const row = await (await getDb())
    .select({
      kind: users.kind,
      mocksGranted: users.mocksGranted,
      mocksUnlimited: users.mocksUnlimited,
      practicePerDay: users.practicePerDay,
      practiceUnlimited: users.practiceUnlimited,
      retriesGranted: users.retriesGranted,
      retriesUnlimited: users.retriesUnlimited,
    })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  return row ?? { kind: "anonymous", ...NO_EXTRA_ACCESS };
}

/** Mocks this account started (home and exam laptop). */
export async function countStartedMocks(userId: string): Promise<number> {
  const row = await (await getDb())
    .select({ n: count() })
    .from(practiceSessions)
    .where(and(eq(practiceSessions.userId, userId), eq(practiceSessions.kind, "full_mock")))
    .get();
  return row?.n ?? 0;
}

/** Retries ("Shu maqsad bilan qayta urinish") this user ever sent: answers that point at an earlier one. */
export async function countRetries(userId: string): Promise<number> {
  const row = await (await getDb())
    .select({ n: count() })
    .from(speakingAttempts)
    .where(and(eq(speakingAttempts.userId, userId), isNotNull(speakingAttempts.previousAttemptId)))
    .get();
  return row?.n ?? 0;
}

/** Practice answers (not part of a mock, not a retry) this user sent since midnight in Tashkent. */
export async function countPracticeToday(userId: string, now = new Date()): Promise<number> {
  const row = await (await getDb())
    .select({ n: count() })
    .from(speakingAttempts)
    .leftJoin(practiceSessions, eq(practiceSessions.id, speakingAttempts.sessionId))
    .where(
      and(
        eq(speakingAttempts.userId, userId),
        gte(speakingAttempts.createdAt, uzDayStart(now).toISOString()),
        isNull(speakingAttempts.previousAttemptId),
        or(isNull(practiceSessions.kind), ne(practiceSessions.kind, "full_mock")),
      ),
    )
    .get();
  return row?.n ?? 0;
}

export interface AccessSummary {
  /** False: nobody is limited (ACCESS_LIMITS off); the numbers are still worked out for the admin panel. */
  limited: boolean;
  registered: boolean;
  mocksLeft: Left;
  mocksStarted: number;
  practicePerDay: Left;
  practiceToday: number;
  practiceLeft: Left;
  retriesLeft: Left;
  retriesUsed: number;
  access: UserAccess;
}

export async function accessSummary(userId: string, now = new Date(), settings?: AccessSettings): Promise<AccessSummary> {
  const s = settings ?? (await readAccessSettings());
  const { kind, ...access } = await readUserAccess(userId);
  const [mocksStarted, practiceToday, retriesUsed] = await Promise.all([countStartedMocks(userId), countPracticeToday(userId, now), countRetries(userId)]);
  return {
    limited: accessLimitsOn(),
    registered: kind === "registered",
    mocksLeft: mocksLeft(s, access, mocksStarted),
    mocksStarted,
    practicePerDay: practicePerDay(s, access),
    practiceToday,
    practiceLeft: practiceLeftToday(s, access, practiceToday),
    retriesLeft: retriesLeft(s, access, mocksStarted, retriesUsed),
    retriesUsed,
    access,
  };
}

/** The lock for a new mock, a new practice answer or a retry, or null when the user may go on. Off: never locked. */
export async function accessLockFor(userId: string | null, what: "mock" | "practice" | "retry", now = new Date()): Promise<AccessLock | null> {
  if (!accessLimitsOn()) return null;
  if (!userId) return what === "mock" ? "mock_needs_account" : what === "retry" ? "retry_needs_account" : null;
  const summary = await accessSummary(userId, now);
  if (what === "retry") {
    if (summary.retriesLeft === "unlimited") return null;
    if (!summary.registered) return "retry_needs_account";
    return summary.retriesLeft > 0 ? null : "no_retries";
  }
  if (what === "mock") {
    if (summary.mocksLeft === "unlimited") return null;
    if (!summary.registered) return "mock_needs_account";
    return summary.mocksLeft > 0 ? null : "no_mocks";
  }
  return summary.practiceLeft === 0 ? "practice_limit" : null;
}

const MOCK_MESSAGES: Record<"no_mocks" | "mock_needs_account", string> = {
  no_mocks: "Mock imtihon uchun ruxsat kerak. Ruxsat olish uchun Telegram orqali yozing.",
  mock_needs_account: "Mock imtihon hisobga beriladi. Hisob oching yoki kiring, keyin ruxsat so’rang.",
};

/** Before a NEW mock is created (a mock in progress is resumed without this). 403 `mock_access_needed` / `account_required`. */
export async function assertCanStartMock(userId: string, now = new Date()): Promise<void> {
  const lock = await accessLockFor(userId, "mock", now);
  if (lock === "no_mocks") throw new HttpError(403, "mock_access_needed", MOCK_MESSAGES.no_mocks);
  if (lock === "mock_needs_account") throw new HttpError(403, "account_required", MOCK_MESSAGES.mock_needs_account);
}

/** Before a practice answer (not part of a mock) is stored. 429 `practice_allowance_reached`. */
export async function assertPracticeAllowance(userId: string, now = new Date()): Promise<void> {
  if ((await accessLockFor(userId, "practice", now)) === "practice_limit") {
    throw new HttpError(
      429,
      "practice_allowance_reached",
      "Bugungi bepul mashq javoblaringiz tugadi. Ertaga yana mashq qila olasiz. Ko’proq kerak bo’lsa, Telegram orqali yozing.",
      secondsToTomorrow(now),
    );
  }
}

/** Before a retry is stored (instead of the practice allowance). 403 `retry_access_needed` / `account_required`. */
export async function assertRetryAllowance(userId: string, now = new Date()): Promise<void> {
  const lock = await accessLockFor(userId, "retry", now);
  if (lock === "no_retries") throw new HttpError(403, "retry_access_needed", RECORDING_LOCKED_MESSAGE.no_retries);
  if (lock === "retry_needs_account") throw new HttpError(403, "account_required", RECORDING_LOCKED_MESSAGE.retry_needs_account);
}

function secondsToTomorrow(now: Date): number {
  return Math.max(60, Math.ceil((uzDayStart(now).getTime() + 24 * 60 * 60 * 1000 - now.getTime()) / 1000));
}

