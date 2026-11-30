/**
 * THE paywall's one config file: package ids, names, mock counts and prices. Nothing else in the app writes a price or a
 * package name; change them here and the page, the Telegram link and the tests follow.
 *
 * Prices are whole so’m. `price` is what a student pays now (the first-users offer); `laterPrice` is what it becomes when
 * the offer ends at `offerEndsAt`. The page crosses `laterPrice` out only while the offer is running, and after the end date
 * `laterPrice` simply IS the price (src/domain/pricing/offer.ts). Never put an invented "old price" in `laterPrice`.
 *
 * PLACEHOLDER values (30 Nov): the numbers come from the CEFRO v2 plan ("Paywall (draft, 30 Nov)"); Umid confirms them.
 */
export interface PricingPackage {
  /** Stable id used in the Telegram link (`?start=<id>-<userCode>`). Letters and digits only; never rename after launch. */
  id: string;
  name: string;
  mocks: number;
  price: number;
  laterPrice: number;
  /** Offered once per account: hidden after the student's first purchase. */
  firstPurchaseOnly: boolean;
  /** At most one: selected by default and tagged "Tavsiya". */
  recommended: boolean;
}

export const PRICING_PACKAGES: readonly PricingPackage[] = [
  { id: "sinov", name: "Sinov", mocks: 1, price: 4_900, laterPrice: 10_000, firstPurchaseOnly: true, recommended: false },
  { id: "tezkor", name: "Tezkor", mocks: 5, price: 39_900, laterPrice: 50_000, firstPurchaseOnly: false, recommended: true },
  { id: "jiddiy", name: "Jiddiy", mocks: 10, price: 69_900, laterPrice: 90_000, firstPurchaseOnly: false, recommended: false },
];

export const PRICING = {
  packages: PRICING_PACKAGES,
  /**
   * When the first-users offer ends: the last instant it is on, with the Asia/Tashkent offset (+05:00, no daylight saving).
   * PLACEHOLDER (2026-12-31). The date shown on the page is the date part of this string. After it, the offer line
   * disappears and every price is its `laterPrice`.
   */
  offerEndsAt: "2026-12-31T23:59:59+05:00",
  /**
   * The CEFRO Telegram bot's username, without "@" (e.g. "cefro_bot"). EMPTY for now: while it is empty the buy button is
   * disabled with a grey note, never a link to nowhere.
   */
  botUsername: "",
} as const;

export type PricingConfig = {
  readonly packages: readonly PricingPackage[];
  readonly offerEndsAt: string;
  readonly botUsername: string;
};
