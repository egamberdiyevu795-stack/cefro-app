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
export type RecordingLock = "guest" | "waiting" | "withdrawn";

/** Null when the caller may record. `required` is the CONSENT_REQUIRED switch: off, nobody is locked. */
export function recordingLock(required: boolean, subject: ConsentSubject | null): RecordingLock | null {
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
};

/** The `?consent=` preview switch of the practice page's mock mode (shows a locked screen; nothing is read). */
export function parseLockPreview(value: string | undefined): RecordingLock | null {
  return value === "guest" || value === "waiting" || value === "withdrawn" ? value : null;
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
