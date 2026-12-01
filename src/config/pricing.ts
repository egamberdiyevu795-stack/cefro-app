/**
 * THE paywall's one config file: package ids, names, mock counts and prices. Nothing else in the app writes a price or a
 * package name; change them here and the page, the Telegram link and the tests follow.
 *
 * Prices are whole so’m. `price` is what a student pays now (the first-users offer); `laterPrice` is what it becomes when
 * the offer ends at `offerEndsAt`, crossed out only while the offer runs (src/domain/pricing/offer.ts). Null `laterPrice`:
 * no crossed-out price, and the price stays the same after the offer. Never put an invented "old price" in `laterPrice`.
 *
 * Layout (the CEFRO v2 plan, "Paywall (draft, 30 Nov)"): the `trial` package sits alone in the top block
 * "Birinchi marta? Sinab ko’ring" and only before the first purchase; the `package` group ("Paketlar") is below it, where the
 * price per mock must go down as the package grows (tested). All of them are one radio group with one black button.
 */
export interface PricingPackage {
  /** Stable id used in the Telegram link (`?start=<id>-<userCode>`). Letters and digits only; never rename after launch. */
  id: string;
  name: string;
  /** "trial": the one-time top block; "package": the "Paketlar" group. */
  group: "trial" | "package";
  mocks: number;
  price: number;
  /** Crossed out while the offer runs, the price after it; null: none (the price stays). */
  laterPrice: number | null;
  /** Offered once per account: hidden after the student's first purchase. */
  firstPurchaseOnly: boolean;
  /** At most one: selected by default and tagged "Tavsiya". */
  recommended: boolean;
}

export const PRICING_PACKAGES: readonly PricingPackage[] = [
  { id: "sinov", name: "Sinov", group: "trial", mocks: 1, price: 4_900, laterPrice: null, firstPurchaseOnly: true, recommended: false },
  { id: "bitta", name: "Bitta", group: "package", mocks: 1, price: 9_900, laterPrice: null, firstPurchaseOnly: false, recommended: false },
  { id: "tezkor", name: "Tezkor", group: "package", mocks: 5, price: 39_900, laterPrice: 50_000, firstPurchaseOnly: false, recommended: true },
  { id: "jiddiy", name: "Jiddiy", group: "package", mocks: 10, price: 69_900, laterPrice: 90_000, firstPurchaseOnly: false, recommended: false },
];

export const PRICING = {
  packages: PRICING_PACKAGES,
  /**
   * When the first-users offer ends: the last instant it is on, with the Asia/Tashkent offset (+05:00, no daylight saving).
   * The date shown on the page is the date part of this string. After it, the offer line disappears and every price with
   * a `laterPrice` becomes that price.
   */
  offerEndsAt: "2026-12-31T23:59:59+05:00",
  /** The CEFRO Telegram bot's username, without "@". The buy button opens https://t.me/<bot>?start=<packageId>-<userCode>. */
  botUsername: "Cefrobot",
  /** What an offline mock at a learning centre costs, for the paywall's comparison table (Umid, 1 Dec). */
  offlineMockPrice: 50_000,
} as const;

export type PricingConfig = {
  readonly packages: readonly PricingPackage[];
  readonly offerEndsAt: string;
  readonly botUsername: string;
};
