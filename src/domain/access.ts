/**
 * Access: how many mocks and scored practice answers an account may use (the owner's request of 2026-11-30: every scored
 * answer costs AI money). Every account gets the FREE amounts from the settings (owner-editable on /admin, so they can
 * change with demand); the owner or an access manager can give one account more, or no limit at all.
 *
 *  - Mocks: free + given, minus the mocks this account has started (home or exam laptop). A started mock counts once,
 *    however many times it is resumed.
 *  - Practice: scored answers a day outside a mock, counted per calendar day in Uzbekistan (resets at midnight in
 *    Tashkent). The free amount is set PER PART (owner, 9 Dec: "free Part 1.1 but not Part 1.2"): each of Part 1.1, 1.2,
 *    2 and 3 has its own number a day, counted on its own. The account's own number (given on /admin) replaces the free
 *    ones when set, and is one total a day for any part.
 *
 * Pure: the numbers come from the database in server/access/access-store.ts.
 */
import { DEFAULT_INVITE_EVERY, parseInviteEvery } from "@/domain/growth/invites";
import { EXAM_PART_IDS, type ExamPartId } from "@/domain/speaking/exam-part";

/** A number for each exam part. */
export type PerPart<T> = Record<ExamPartId, T>;

export function perPart<T>(make: (part: ExamPartId) => T): PerPart<T> {
  return Object.fromEntries(EXAM_PART_IDS.map((part) => [part, make(part)])) as PerPart<T>;
}

export interface AccessSettings {
  /** Mocks every account may start without being given any. */
  freeMocks: number;
  /** Scored practice answers a day every account gets, for each part on its own (0: that part is not free). */
  freePracticeByPart: PerPart<number>;
  /** Retries ("Shu maqsad bilan qayta urinish" on a mock answer) every account gets on top of the one free retry per mock. */
  freeRetries: number;
  /** Friends who must sign up AND have a first answer scored for 1 full mock (domain/growth/invites.ts). */
  inviteEvery: number;
  /** The support Telegram username, without "@". */
  supportTelegram: string;
  /**
   * The free full mock for NEW students (month plan, 20 Dec; Umid 21 Dec: built now, switched on only after the lessons are
   * fixed): when the owner switches it on, every account made from that moment gets one free full mock. Null: off. Older
   * accounts never get it, so switching it on costs nothing for the students already here.
   */
  newStudentFreeMockFrom: string | null;
  /**
   * The daily plan (Umid, 27 Dec): the Darslar tab as part cards with the lessons grouped into days, Home's "Bugun" card and
   * the day-end card after a day's last lesson. On by default; the owner switches it off to go back to the old pages.
   */
  dayPlan: boolean;
}

/** Owner, 9 Dec 2026: every account gets ONE free full mock, one time only, and no free practice answers a day (migration 0024 stores the same). */
export const DEFAULT_ACCESS_SETTINGS: AccessSettings = {
  // Owner, 10 Dec: no free full mock (cost); lessons are the free way in. Migration 0026 sets the stored value too.
  freeMocks: 0,
  freePracticeByPart: perPart(() => 0),
  freeRetries: 0,
  inviteEvery: DEFAULT_INVITE_EVERY,
  supportTelegram: "eu_o5",
  newStudentFreeMockFrom: null,
  dayPlan: true,
};

/** The keys of `app_settings` rows. */
export const SETTING_KEYS = {
  freeMocks: "free_mocks",
  /** Before the per-part numbers (9 Dec): one number for every part. Read only, as the fallback for a part not saved yet. */
  freePracticePerDay: "free_practice_per_day",
  freePracticeByPart: { "1.1": "free_practice_1_1", "1.2": "free_practice_1_2", "2": "free_practice_2", "3": "free_practice_3" } as PerPart<string>,
  freeRetries: "free_retries",
  inviteEvery: "invite_every",
  supportTelegram: "support_telegram",
  /** An ISO time, or "" for off. */
  newStudentFreeMockFrom: "new_student_free_mock_from",
  /** "1" on, "0" off; missing: the default. */
  dayPlan: "day_plan",
} as const;

/** The highest number the admin panel accepts for an amount. */
export const MAX_AMOUNT = 1000;

export interface UserAccess {
  mocksGranted: number;
  mocksUnlimited: boolean;
  /** Null: the free amount. */
  practicePerDay: number | null;
  practiceUnlimited: boolean;
  /** Retries ("Shu maqsad bilan qayta urinish" on a mock answer) given on /admin, on top of the free one per mock. */
  retriesGranted: number;
  /** No retry limit for this account. */
  retriesUnlimited: boolean;
  /** Single-part AI tests given on /admin for each part on its own (owner, 26 Dec), used after the daily free ones. */
  partTestsGranted: PerPart<number>;
}

export const NO_EXTRA_ACCESS: UserAccess = {
  mocksGranted: 0,
  mocksUnlimited: false,
  practicePerDay: null,
  practiceUnlimited: false,
  retriesGranted: 0,
  retriesUnlimited: false,
  partTestsGranted: perPart(() => 0),
};

/** Given single-part tests of each part not used yet (never below zero). */
export function partTestsLeft(access: Pick<UserAccess, "partTestsGranted">, used: PerPart<number>): PerPart<number> {
  return perPart((part) => Math.max(0, access.partTestsGranted[part] - used[part]));
}

/** The subscription's AI checks not used yet: 0 once its days are over (owner, 27 Dec: unused ones end with it). */
export function planChecksLeft(plan: { until: Date | null; checks: number }, used: number, now: Date): number {
  if (!plan.until || plan.until.getTime() <= now.getTime()) return 0;
  return Math.max(0, plan.checks - used);
}

/** "unlimited", or how many are left (never below zero). */
export type Left = number | "unlimited";

/**
 * `converted`: mock credits turned into retries (domain/credits.ts); `started`: own mocks, not teacher class mocks;
 * `earned`: the free mock for finishing every lesson of a part (domain/plan.ts, 0 or 1).
 */
export function mocksLeft(settings: AccessSettings, access: UserAccess, started: number, converted = 0, earned = 0): Left {
  if (access.mocksUnlimited) return "unlimited";
  return Math.max(0, settings.freeMocks + access.mocksGranted + earned - started - converted);
}

/**
 * The one mock left is a free one and nothing was bought or given by hand, so the next mock costs money: the app says so
 * before the student uses it (owner, 27 Dec).
 */
export const isOnlyFreeMock = (left: Left, access: Pick<UserAccess, "mocksGranted">): boolean => left === 1 && access.mocksGranted === 0;

/** Today's practice answers outside a mock: all of them, and those of each part (an unknown task counts in `total` only). */
export interface PracticeUsed {
  total: number;
  byPart: PerPart<number>;
}

export const NO_PRACTICE_USED: PracticeUsed = { total: 0, byPart: perPart(() => 0) };

/**
 * The daily practice allowance: "unlimited", the account's own number (one total for any part), or the free numbers,
 * one per part.
 */
export type PracticeAllowance = { kind: "unlimited" } | { kind: "total"; perDay: number } | { kind: "per_part"; perDay: PerPart<number> };

export function practiceAllowance(settings: AccessSettings, access: UserAccess): PracticeAllowance {
  if (access.practiceUnlimited) return { kind: "unlimited" };
  if (access.practicePerDay !== null) return { kind: "total", perDay: access.practicePerDay };
  return { kind: "per_part", perDay: settings.freePracticeByPart };
}

/** How many answers of `part` this account may still send today. */
export function practiceLeftForPart(settings: AccessSettings, access: UserAccess, used: PracticeUsed, part: ExamPartId): Left {
  const a = practiceAllowance(settings, access);
  if (a.kind === "unlimited") return "unlimited";
  if (a.kind === "total") return Math.max(0, a.perDay - used.total);
  return Math.max(0, a.perDay[part] - used.byPart[part]);
}

/** A day's answers for any part together (the free numbers added up): what the admin panel and the task list show. */
export function practicePerDay(settings: AccessSettings, access: UserAccess): Left {
  const a = practiceAllowance(settings, access);
  if (a.kind === "unlimited") return "unlimited";
  if (a.kind === "total") return a.perDay;
  return EXAM_PART_IDS.reduce((sum, part) => sum + a.perDay[part], 0);
}

/** What is left today for any part together. */
export function practiceLeftToday(settings: AccessSettings, access: UserAccess, used: PracticeUsed): Left {
  const a = practiceAllowance(settings, access);
  if (a.kind === "unlimited") return "unlimited";
  if (a.kind === "total") return Math.max(0, a.perDay - used.total);
  return EXAM_PART_IDS.reduce((sum, part) => sum + Math.max(0, a.perDay[part] - used.byPart[part]), 0);
}

const UZ_OFFSET_MS = 5 * 60 * 60 * 1000; // Uzbekistan is UTC+5 all year (no daylight saving time).
const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight in Tashkent at the start of `now`'s day, as a UTC instant. */
export function uzDayStart(now: Date): Date {
  return new Date(Math.floor((now.getTime() + UZ_OFFSET_MS) / DAY_MS) * DAY_MS - UZ_OFFSET_MS);
}

/** A whole number from 0 to MAX_AMOUNT, or null. */
export function parseAmount(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  return Number.isInteger(n) && n >= 0 && n <= MAX_AMOUNT ? n : null;
}

/** "@eu_o5", "eu_o5", "t.me/eu_o5" or "https://t.me/eu_o5" → "eu_o5"; null when it is not a Telegram username. */
export function normaliseTelegram(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const handle = value.trim().replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i, "").replace(/^@/, "").replace(/\/$/, "");
  return /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(handle) ? handle : null;
}

export function telegramUrl(handle: string): string {
  return `https://t.me/${handle}`;
}

/** The settings from `app_settings` rows: a missing or broken row falls back to the default. */
export function settingsFromRows(rows: readonly { key: string; value: string }[]): AccessSettings {
  const get = (key: string) => rows.find((r) => r.key === key)?.value;
  return {
    freeMocks: parseAmount(get(SETTING_KEYS.freeMocks)) ?? DEFAULT_ACCESS_SETTINGS.freeMocks,
    freePracticeByPart: perPart(
      (part) =>
        parseAmount(get(SETTING_KEYS.freePracticeByPart[part])) ??
        parseAmount(get(SETTING_KEYS.freePracticePerDay)) ??
        DEFAULT_ACCESS_SETTINGS.freePracticeByPart[part],
    ),
    freeRetries: parseAmount(get(SETTING_KEYS.freeRetries)) ?? DEFAULT_ACCESS_SETTINGS.freeRetries,
    inviteEvery: parseInviteEvery(get(SETTING_KEYS.inviteEvery)) ?? DEFAULT_ACCESS_SETTINGS.inviteEvery,
    supportTelegram: normaliseTelegram(get(SETTING_KEYS.supportTelegram)) ?? DEFAULT_ACCESS_SETTINGS.supportTelegram,
    newStudentFreeMockFrom: parseInstant(get(SETTING_KEYS.newStudentFreeMockFrom)),
    dayPlan: get(SETTING_KEYS.dayPlan) === "0" ? false : get(SETTING_KEYS.dayPlan) === "1" ? true : DEFAULT_ACCESS_SETTINGS.dayPlan,
  };
}

/** A stored ISO time, or null (empty, missing or broken). */
function parseInstant(value: string | undefined): string | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

/** 1 when this account was made after the owner switched the new-student free mock on, else 0. */
export function newStudentMocks(settings: Pick<AccessSettings, "newStudentFreeMockFrom">, createdAt: Date | null): number {
  if (!settings.newStudentFreeMockFrom || !createdAt) return 0;
  return createdAt.toISOString() >= settings.newStudentFreeMockFrom ? 1 : 0;
}

/** What one change on the admin panel may do to one account. Every field is optional; at least one must be set. */
export interface AccessChange {
  /** Mocks to add (negative takes given ones back; the given total never goes below zero). */
  addMocks?: number;
  mocksUnlimited?: boolean;
  /** Null: back to the free amount. */
  practicePerDay?: number | null;
  practiceUnlimited?: boolean;
  /** Retries to add (negative takes given ones back; the given total never goes below zero). */
  addRetries?: number;
  retriesUnlimited?: boolean;
  /** Owner only. */
  accessManager?: boolean;
  /** Owner only: "AI-scored lesson 7" (Part 1.1 / 1.2) on or off for this account. */
  lesson7Ai?: boolean;
  /** Single-part tests of one part to add (negative takes given ones back; never below zero). */
  addPartTests?: { part: ExamPartId; n: number };
}

/** The change from a request body, or a message saying what is wrong with it. */
export function parseAccessChange(body: unknown): { change: AccessChange } | { problem: string } {
  if (!body || typeof body !== "object") return { problem: "O’zgarish topilmadi." };
  const b = body as Record<string, unknown>;
  const change: AccessChange = {};
  if (b.addMocks !== undefined) {
    if (typeof b.addMocks !== "number" || !Number.isInteger(b.addMocks) || b.addMocks === 0 || Math.abs(b.addMocks) > MAX_AMOUNT) {
      return { problem: `Mocklar soni 1 dan ${MAX_AMOUNT} gacha bo’lsin.` };
    }
    change.addMocks = b.addMocks;
  }
  if (b.addRetries !== undefined) {
    if (typeof b.addRetries !== "number" || !Number.isInteger(b.addRetries) || b.addRetries === 0 || Math.abs(b.addRetries) > MAX_AMOUNT) {
      return { problem: `Qayta urinishlar soni 1 dan ${MAX_AMOUNT} gacha bo’lsin.` };
    }
    change.addRetries = b.addRetries;
  }
  if (b.addPartTests !== undefined) {
    const a = b.addPartTests as Record<string, unknown> | null;
    const part = a?.part;
    const n = a?.n;
    if (typeof part !== "string" || !(EXAM_PART_IDS as readonly string[]).includes(part)) return { problem: "Noto’g’ri part." };
    if (typeof n !== "number" || !Number.isInteger(n) || n === 0 || Math.abs(n) > MAX_AMOUNT) return { problem: `Testlar soni 1 dan ${MAX_AMOUNT} gacha bo’lsin.` };
    change.addPartTests = { part: part as ExamPartId, n };
  }
  for (const key of ["mocksUnlimited", "practiceUnlimited", "retriesUnlimited", "accessManager", "lesson7Ai"] as const) {
    if (b[key] === undefined) continue;
    if (typeof b[key] !== "boolean") return { problem: "Noto’g’ri qiymat." };
    // Numbers only (owner, 30 Nov): "unlimited" can be switched off but never on.
    if (key !== "accessManager" && key !== "lesson7Ai" && b[key] === true) return { problem: "Cheksiz ruxsat berilmaydi: sonini yozing." };
    change[key] = b[key];
  }
  if (b.practicePerDay !== undefined) {
    if (b.practicePerDay === null) change.practicePerDay = null;
    else {
      const n = parseAmount(b.practicePerDay);
      if (n === null) return { problem: `Kunlik mashq 0 dan ${MAX_AMOUNT} gacha bo’lsin.` };
      change.practicePerDay = n;
    }
  }
  return Object.keys(change).length ? { change } : { problem: "O’zgarish topilmadi." };
}

/** The account's access after the change. */
export function applyAccessChange(access: UserAccess, change: AccessChange): UserAccess {
  return {
    mocksGranted: Math.max(0, access.mocksGranted + (change.addMocks ?? 0)),
    mocksUnlimited: change.mocksUnlimited ?? access.mocksUnlimited,
    practicePerDay: change.practicePerDay === undefined ? access.practicePerDay : change.practicePerDay,
    practiceUnlimited: change.practiceUnlimited ?? access.practiceUnlimited,
    retriesGranted: Math.max(0, access.retriesGranted + (change.addRetries ?? 0)),
    retriesUnlimited: change.retriesUnlimited ?? access.retriesUnlimited,
    partTestsGranted: perPart((part) =>
      change.addPartTests?.part === part ? Math.max(0, access.partTestsGranted[part] + change.addPartTests.n) : access.partTestsGranted[part],
    ),
  };
}

/** "5 ta", "Cheksiz". */
export function leftLabel(left: Left): string {
  return left === "unlimited" ? "Cheksiz" : `${left} ta`;
}

/** "Telegram orqali yozish": /support redirects to the owner's support Telegram (app/support/route.ts). */
export const SUPPORT_HREF = "/support";

/** "+5 mock", "Cheksiz mashq yoqildi", … */
export function describeChange(change: AccessChange): string {
  const parts: string[] = [];
  if (change.addMocks) parts.push(change.addMocks > 0 ? `+${change.addMocks} mock` : `${change.addMocks} mock`);
  if (change.mocksUnlimited !== undefined) parts.push(change.mocksUnlimited ? "cheksiz mock yoqildi" : "cheksiz mock o’chirildi");
  if (change.practicePerDay !== undefined) parts.push(change.practicePerDay === null ? "kunlik mashq: bepul miqdor" : `kunlik mashq: ${change.practicePerDay}`);
  if (change.practiceUnlimited !== undefined) parts.push(change.practiceUnlimited ? "cheksiz mashq yoqildi" : "cheksiz mashq o’chirildi");
  if (change.addRetries) parts.push(change.addRetries > 0 ? `+${change.addRetries} qayta urinish` : `${change.addRetries} qayta urinish`);
  if (change.retriesUnlimited !== undefined) parts.push(change.retriesUnlimited ? "cheksiz qayta urinish yoqildi" : "cheksiz qayta urinish o’chirildi");
  if (change.accessManager !== undefined) parts.push(change.accessManager ? "ruxsat beruvchi qilindi" : "ruxsat beruvchilikdan olindi");
  if (change.lesson7Ai !== undefined) parts.push(change.lesson7Ai ? "AI baholi 7-dars yoqildi" : "AI baholi 7-dars o’chirildi");
  return parts.join(", ") || "o’zgarish";
}
