import { userCodeOf } from "@/domain/credits";

/** The paywall's pure helpers (browser- and server-safe): how a price is written and the Telegram link. */

/** "19 000": groups of three digits with a no-break space, so a price never wraps in the middle. */
export function formatSom(amount: number): string {
  return String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
}

/**
 * A short code for the Telegram link: the first 8 characters of the user id. Not the whole id, which for an anonymous
 * browser is its login cookie. The owner finds the student with `id LIKE '<code>%'`.
 */
export function userCode(userId: string | null | undefined): string {
  return userCodeOf(userId ?? "") || "guest";
}

/** A Telegram username: 5 to 32 letters, digits or underscores, optionally typed with a leading "@". Null when it is not one. */
export function cleanBotUsername(raw: string): string | null {
  const name = raw.trim().replace(/^@/, "");
  return /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(name) ? name : null;
}

/** `https://t.me/<bot>?start=<planId>-<userCode>`, or null while the bot is not configured (the button is then disabled). */
export function telegramHref(botUsername: string, planId: string, code: string): string | null {
  const bot = cleanBotUsername(botUsername);
  if (!bot || !/^[A-Za-z0-9]+$/.test(planId) || !/^[A-Za-z0-9]+$/.test(code)) return null;
  return `https://t.me/${bot}?start=${planId}-${code}`;
}

/** The Tashkent calendar day of an instant (UTC+5 all year, no daylight saving). */
export function tashkentDay(date: Date): { day: number; month: number } {
  const local = new Date(date.getTime() + 5 * 60 * 60 * 1000);
  return { day: local.getUTCDate(), month: local.getUTCMonth() + 1 };
}

/**
 * Where the student opened the plan screen from, for the analytics of the buy button. `?sabab=` (why they were sent there)
 * wins; otherwise `?manba=` (which link they tapped). Anything else, or nothing, is "direct" (typed or shared address).
 */
export const PRICING_SOURCES = {
  darslar: "lesson_locked",
  mock: "mock_locked",
  balans: "answer_locked",
  "darslar-banner": "lessons_banner",
  profil: "profile",
  "mock-natija": "mock_result",
  footer: "footer",
  "sinov-home": "trial_home",
  "sinov-bot": "trial_bot",
} as const;
export type PricingSource = (typeof PRICING_SOURCES)[keyof typeof PRICING_SOURCES] | "direct";

export function pricingSource(sabab: string | null | undefined, manba: string | null | undefined): PricingSource {
  for (const key of [sabab, manba]) {
    if (key && Object.hasOwn(PRICING_SOURCES, key)) return PRICING_SOURCES[key as keyof typeof PRICING_SOURCES];
  }
  return "direct";
}

/**
 * The plan's properties on both purchase events, so the click (browser) and the approved payment (server, the owner's tap
 * in the bot) can be compared one to one. Prices are whole so’m.
 */
export function planEventProperties(plan: { id: string; name: string; price: number; days: number; mocks: number }) {
  return { package_id: plan.id, plan_name: plan.name, price: plan.price, currency: "UZS", days: plan.days, mocks: plan.mocks } as const;
}
