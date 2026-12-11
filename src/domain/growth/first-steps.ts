/**
 * Admin → Overview, "First steps": of the accounts that signed up in the last 30 days, how many took each first step,
 * split at the 9 Dec release (free mock for new accounts, Part 1.2 first, Telegram bot login; live 9 Dec 22:00 Tashkent),
 * so the owner sees whether new sign-ups now get going. Pure: the server passes one row per account.
 */
export const FIRST_STEPS_RELEASE = "2026-12-09T17:00:00.000Z"; // 9 Dec 22:00 Tashkent
export const FIRST_STEPS_DAYS = 30;

export interface FirstStepsAccount {
  createdAt: string;
  telegram: boolean;
  /** Finished the CEFRO intro, or has any lesson opened or finished. */
  openedLesson: boolean;
  finishedLesson: boolean;
  startedMock: boolean;
  sentAnswer: boolean;
}

export interface FirstStepsColumn {
  signedUp: number;
  telegram: number;
  openedLesson: number;
  finishedLesson: number;
  startedMock: number;
  sentAnswer: number;
  /** Opened a lesson or started a mock or sent an answer. */
  anyStep: number;
}

const EMPTY: FirstStepsColumn = { signedUp: 0, telegram: 0, openedLesson: 0, finishedLesson: 0, startedMock: 0, sentAnswer: 0, anyStep: 0 };

export function firstSteps(accounts: readonly FirstStepsAccount[], release = FIRST_STEPS_RELEASE): { before: FirstStepsColumn; after: FirstStepsColumn } {
  const before = { ...EMPTY };
  const after = { ...EMPTY };
  for (const a of accounts) {
    const c = a.createdAt >= release ? after : before;
    c.signedUp++;
    if (a.telegram) c.telegram++;
    if (a.openedLesson) c.openedLesson++;
    if (a.finishedLesson) c.finishedLesson++;
    if (a.startedMock) c.startedMock++;
    if (a.sentAnswer) c.sentAnswer++;
    if (a.openedLesson || a.startedMock || a.sentAnswer) c.anyStep++;
  }
  return { before, after };
}

/** "3 of 7 (43%)", or "0" for an empty column. */
export function share(part: number, whole: number): string {
  return whole === 0 ? "0" : `${part} of ${whole} (${Math.round((part / whole) * 100)}%)`;
}
