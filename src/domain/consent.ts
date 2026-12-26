import { LESSONS_FREE } from "@/config/pricing";
import { COST_COPY, CREDITS_COPY } from "@/content/copy/uz";
/**
 * Pilot consent (docs/consent-design.md, "Pilot route"). Pure and browser-safe: which screen a student sees and
 * whether a stored consent unlocks recording or teacher sharing. The owner records consent by hand with
 * scripts/set-consent.mjs; nothing in the app can set it.
 */
import { AUDIO_RETENTION_DAYS, shortDate } from "./audio-retention";

export type ConsentStatus = "granted" | "withdrawn";

/** What the server knows about the caller, for the consent check. */
export interface ConsentSubject {
  kind: "anonymous" | "registered";
  consentStatus: ConsentStatus | null;
  consentTeacherSharing: boolean;
}

/**
 * Why recording is locked: `guest` (no account: a guest never records), `waiting` (an account with no consent yet),
 * `withdrawn` (consent was taken back).
 */
/** Locked by pilot consent. */
export type ConsentLock = "guest" | "waiting" | "withdrawn";
/**
 * Locked by access (domain/access.ts): no mock left, a mock needs an account (mocks are given to accounts), or today's
 * practice answers are used up. Shown on the same locked screen as consent.
 */
export type AccessLock = "no_mocks" | "no_retries" | "mock_needs_account" | "practice_limit" | "telegram_needed" | CostLock;
/**
 * Locked by cost control (server/cost/ai-cost.ts): scoring needs an account, the owner's kill switch is on, or today's
 * AI budget is used up. Shown on the same locked screen before the student records.
 */
export type CostLock = "scoring_needs_account" | "ai_paused" | "budget_reached";
export type RecordingLock = ConsentLock | AccessLock;

/** Null when the caller may record. `required` is the CONSENT_REQUIRED switch: off, nobody is locked. */
export function recordingLock(required: boolean, subject: ConsentSubject | null): ConsentLock | null {
  if (!required) return null;
  if (!subject || subject.kind !== "registered") return "guest";
  if (subject.consentStatus === "granted") return null;
  return subject.consentStatus === "withdrawn" ? "withdrawn" : "waiting";
}

/** Teacher sharing needs recording consent and the teacher-sharing flag (when the switch is on). */
export function canShareWithTeacher(required: boolean, subject: ConsentSubject | null): boolean {
  if (!required) return true;
  return recordingLock(true, subject) === null && subject!.consentTeacherSharing;
}

export const RECORDING_LOCKED_MESSAGE: Record<RecordingLock, string> = {
  guest: "Yozib olish uchun hisob kerak. Hisob oching yoki kiring, keyin ota-onangiz yoki vasiyingizdan tasdiqlashini so’rang va biz yozib olishni ochamiz.",
  waiting: "Ota-onangiz yoki vasiyingizdan tasdiqlashini so’rang, keyin yozib olishni ochamiz.",
  withdrawn: "Yozib olishga rozilik bekor qilindi. Ota-onangiz yoki vasiyingizdan qayta tasdiqlashini so’rang, keyin yozib olishni ochamiz.",
  no_mocks: CREDITS_COPY.noMocks,
  no_retries: CREDITS_COPY.noRetries,
  mock_needs_account: CREDITS_COPY.mockNeedsAccount,
  // DRAFT (Claude, 11 Dec): points to the plan screen instead of "contact the admin".
  // While the lessons are free the plan is not sold (LESSONS_FREE), so it is not mentioned (approved by Umid 24 Dec).
  // 26 Dec: "balans" said nothing to a student who never had one. What opens it, and the price, in one sentence. Approved by Umid 26 Dec.
  practice_limit: LESSONS_FREE
    ? CREDITS_COPY.practicePaid
    : "Javobingizni yozib olish uchun balansingiz yetarli emas. Obunani ko‘ring: unda to‘liq mock imtihonlar bor.",
  telegram_needed: COST_COPY.telegramNeeded,
  scoring_needs_account: COST_COPY.accountRequired,
  ai_paused: COST_COPY.paused,
  budget_reached: COST_COPY.budgetReached,
};

/** The `?consent=` preview switch of the practice page's mock mode (shows a locked screen; nothing is read). */
export function parseLockPreview(value: string | undefined): RecordingLock | null {
  const locks: readonly RecordingLock[] = ["guest", "waiting", "withdrawn", "no_mocks", "no_retries", "mock_needs_account", "practice_limit", "telegram_needed", "scoring_needs_account", "ai_paused", "budget_reached"];
  return locks.find((lock) => lock === value) ?? null;
}

/** What the Account page shows about an account's own consent (pilot: set by the owner's script). */
export interface ConsentRecord {
  status: ConsentStatus | null;
  /** When the owner last set it (ISO time). */
  at: string | null;
  teacherSharing: boolean;
}

/** The `?consent=` preview of the Account page's mock mode (a made-up record; nothing is read). */
export function parseConsentPreview(value: string | undefined, now: Date): ConsentRecord | null {
  const at = now.toISOString();
  if (value === "waiting") return { status: null, at: null, teacherSharing: false };
  if (value === "granted") return { status: "granted", at, teacherSharing: false };
  if (value === "withdrawn") return { status: "withdrawn", at, teacherSharing: false };
  return null;
}

/** The Account page's "Yozib olishga rozilik" lines: a heading, what it means, and the audio rule. Plain, no blame. */
export function consentLines(record: ConsentRecord): { title: string; body: string; retention: string } {
  const retention = `Yozuvlar baholangandan ${AUDIO_RETENTION_DAYS} kun keyin o’chiriladi. Matnlar va fikrlar hisobingizni o’chirmaguningizcha saqlanadi.`;
  if (record.status === "granted") {
    return {
      title: record.at ? `Rozilik ${shortDate(record.at)} da qayd etildi` : "Rozilik qayd etildi",
      body: `Yozib olish ochiq. Ustoz bilan ulashish: ${record.teacherSharing ? "rozilik berilgan" : "rozilik berilmagan"}.`,
      retention,
    };
  }
  if (record.status === "withdrawn") {
    return {
      title: record.at ? `Rozilik ${shortDate(record.at)} da bekor qilindi` : "Rozilik bekor qilindi",
      body: "Yozib olish yopiq. Oldingi javoblaringiz hisobingizni pastda o’chirmaguningizcha saqlanadi.",
      retention,
    };
  }
  return {
    title: "Rozilik kutilmoqda",
    body:
      "Ota-onangiz yoki vasiyingiz rozi bo’lgach (18 yoshdan katta bo’lsangiz, o’zingiz) va sizni taklif qilgan odam buni qayd etgach, yozib olish ochiladi.",
    retention,
  };
}
