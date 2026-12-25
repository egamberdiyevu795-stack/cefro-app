/**
 * THE paywall's one config file: the plan, its price, what it includes, and the free trial. Nothing else in the app writes
 * a price or a plan name; change them here and the page, the Telegram bot and the tests follow.
 *
 * Owner decisions, 11 Dec 2026 (thread "Add 10-day free trial and plan paywall"):
 *  - ONE plan for now: 19 000 so’m = every lesson open for 30 days + 2 full mocks. It replaces the old mock packages
 *    (Sinov 4 900, Bitta 9 900, Tezkor 39 900, Jiddiy 69 900).
 *  - A real 10-day free trial of the lessons. New accounts: 10 days from sign-up. Accounts made before the trial went live:
 *    10 days from `trial.startsAt` (nobody is locked out the day it ships, many have their exam this week).
 *  - One free full mock, earned once by finishing every lesson of any one part (domain/plan.ts).
 *
 * Prices are whole so’m.
 */
export interface PricingPlan {
  /** Stable id used in the Telegram link (`?start=<id>-<userCode>`). Letters and digits only; never rename after launch. */
  id: string;
  name: string;
  price: number;
  /** How long every lesson stays open after the owner approves the payment. */
  days: number;
  /** Full mocks added to the account when the payment is approved. */
  mocks: number;
}

export const PLAN: PricingPlan = { id: "oylik", name: "CEFRO 30 kun", price: 19_000, days: 30, mocks: 2 };

/**
 * Owner, 14 Dec: one full mock on its own, for a student who wants a mock without the plan (the plan stays the only way to
 * open lessons). `days: 0`: lessons are not opened or extended.
 */
export const MOCK_PRICE = 5_000;
/** Owner, 15 Dec: the student picks how many mocks (1–5) with − and + on /pricing; each count is its own product. */
export const MOCK_MAX = 5;
export const MOCK_PACKS: readonly PricingPlan[] = Array.from({ length: MOCK_MAX }, (_, i) => ({
  id: `mock${i + 1}`,
  name: `${i + 1} ta mock`,
  price: MOCK_PRICE * (i + 1),
  days: 0,
  mocks: i + 1,
}));
export const MOCK_PACK: PricingPlan = MOCK_PACKS[0];
export const isMockPack = (id: string | null | undefined): boolean => MOCK_PACKS.some((p) => p.id === id);

/** Everything the bot can sell, by its id in the Telegram link. */
export const PRODUCTS: readonly PricingPlan[] = [PLAN, ...MOCK_PACKS];
export const productById = (id: string | null | undefined): PricingPlan | undefined => PRODUCTS.find((p) => p.id === id);

/**
 * Owner, 23 Dec: every lesson stays open for everyone until 25% of the students who start each part reach its AI test. While
 * this is true no lesson locks, the 30-day plan is not sold (it sells the lessons), and the bot's "your free days end"
 * messages stop. AI scores and mocks keep their own limits. Set to false to bring back TRIAL and the plan as they were.
 */
export const LESSONS_FREE: boolean = true;

export const TRIAL = {
  /** Free days of lessons for accounts made on or after `shortFrom` (owner, 20 Dec: 3 days, was 10). */
  days: 3,
  /** Accounts made before this keep the old 10 days. */
  shortFrom: "2026-12-21T00:00:00+05:00",
  legacyDays: 10,
  /**
   * The day the trial went live, with the Asia/Tashkent offset (+05:00). An account made before it gets its 10 days from
   * here, not from its sign-up. Set to the release day when this ships.
   */
  startsAt: "2026-12-11T15:00:00+05:00",
} as const;

export const PRICING = {
  plan: PLAN,
  trial: TRIAL,
  /** The CEFRO Telegram bot's username, without "@". The buy button opens https://t.me/<bot>?start=<planId>-<userCode>. */
  botUsername: "Cefrobot",
} as const;
