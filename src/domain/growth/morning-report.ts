/**
 * The owner's 08:00 report in the bot's admin chat (owner, 14 Dec: short, against the week's goal, ending with one task).
 * Pure: the numbers come from server/growth/morning-report.ts. Text approved as a draft on 14 Dec.
 */

/** New sign-ups wanted per day, by Tashkent weekday (0 = Sunday). Sprint plan, 14 Dec: 150 from Tuesday to Sunday. */
export const DAILY_SIGNUP_GOAL: Readonly<Record<number, number>> = { 1: 20, 2: 20, 3: 20, 4: 25, 5: 25, 6: 30, 0: 30 };
export const WEEK_SIGNUP_GOAL = Object.values(DAILY_SIGNUP_GOAL).reduce((a, b) => a + b, 0);

export interface MorningStats {
  /** Tashkent weekday of "yesterday" (0 = Sunday). */
  weekday: number;
  newYesterday: number;
  /** New sign-ups from Monday up to and including yesterday. */
  newThisWeek: number;
  /** Students who finished a lesson yesterday, and of them those who signed up before yesterday. */
  studied: number;
  returned: number;
  trialEndsToday: number;
  paymentsYesterday: number;
  stoppedAfterIntro: number;
}

function bar(done: number, goal: number, width = 8): string {
  const filled = Math.max(0, Math.min(width, Math.round((done / Math.max(1, goal)) * width)));
  return "▓".repeat(filled) + "░".repeat(width - filled);
}

export function morningReport(s: MorningStats): string {
  const goal = DAILY_SIGNUP_GOAL[s.weekday] ?? 20;
  const task =
    s.stoppedAfterIntro > 0
      ? `👉 Bugun: faqat intro qilgan ${Math.min(5, s.stoppedAfterIntro)} ta o‘quvchiga yozing (Admin → Students)`
      : s.trialEndsToday > 0
        ? `👉 Bugun: sinovi tugayotgan ${s.trialEndsToday} ta o‘quvchiga yozing`
        : `👉 Bugun: kanalingizda CEFRO haqida bitta post qiling`;
  return [
    `☀️ Kecha: +${s.newYesterday} yangi o‘quvchi (maqsad ${goal} ${s.newYesterday >= goal ? "✅" : "⏳"})`,
    `Hafta: ${s.newThisWeek}/${WEEK_SIGNUP_GOAL} ${bar(s.newThisWeek, WEEK_SIGNUP_GOAL)}`,
    `Dars qilganlar: ${s.studied} · qaytib kelganlar: ${s.returned}`,
    `Sinovi bugun tugaydi: ${s.trialEndsToday} · to‘lovlar: ${s.paymentsYesterday}`,
    task,
  ].join("\n");
}
