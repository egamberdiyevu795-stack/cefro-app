import { PRICING, type PricingConfig } from "@/config/pricing";
import { userCodeOf } from "@/domain/credits";

/**
 * The paywall's pure rules (browser- and server-safe): what each package costs right now, which packages are shown, and the
 * Telegram link. Config is passed in so the tests can use their own; the default is src/config/pricing.ts.
 */

export interface PackageView {
  id: string;
  name: string;
  group: "trial" | "package";
  mocks: number;
  /** What it costs now: the offer price while the offer runs, the later price after. */
  price: number;
  perMock: number;
  /** Crossed out in muted grey: only while the offer runs, and then it is really the price afterwards. Null otherwise. */
  laterPrice: number | null;
  recommended: boolean;
}

/** An unreadable end date counts as "the offer is over": the later (real) prices show, nothing is crossed out. */
export function offerActive(now: number, config: Pick<PricingConfig, "offerEndsAt"> = PRICING): boolean {
  const ends = Date.parse(config.offerEndsAt);
  return Number.isFinite(ends) && now <= ends;
}

/** The end date as written in the config (Tashkent calendar day), for the offer line. Null when it cannot be read. */
export function offerEndDate(config: Pick<PricingConfig, "offerEndsAt"> = PRICING): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(config.offerEndsAt);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** The packages to show, in config order. `purchased`: the student already bought once, so first-purchase-only ones are hidden. */
export function packageViews(options: { now: number; purchased: boolean; config?: PricingConfig }): PackageView[] {
  const config = options.config ?? PRICING;
  const offer = offerActive(options.now, config);
  return config.packages
    .filter((p) => !(p.firstPurchaseOnly && options.purchased))
    .map((p) => {
      const price = offer || p.laterPrice === null ? p.price : p.laterPrice;
      return {
        id: p.id,
        name: p.name,
        group: p.group,
        mocks: p.mocks,
        price,
        perMock: Math.round(price / p.mocks),
        laterPrice: offer ? p.laterPrice : null,
        recommended: p.recommended,
      };
    });
}

/** The "Paketlar" group's price per mock goes down as the package grows (strictly). */
export function perMockGoesDown(views: readonly PackageView[]): boolean {
  const group = views.filter((v) => v.group === "package").sort((a, b) => a.mocks - b.mocks);
  return group.every((v, i) => i === 0 || v.perMock < group[i - 1].perMock);
}

/** The package selected on arrival: the recommended one, else the first shown. */
export function defaultPackageId(views: readonly PackageView[]): string | undefined {
  return (views.find((v) => v.recommended) ?? views[0])?.id;
}

/** "39 900": groups of three digits with a no-break space, so a price never wraps in the middle. */
export function formatSom(amount: number): string {
  return String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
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

/** `https://t.me/<bot>?start=<packageId>-<userCode>`, or null while the bot is not configured (the button is then disabled). */
export function telegramHref(botUsername: string, packageId: string, code: string): string | null {
  const bot = cleanBotUsername(botUsername);
  if (!bot || !/^[A-Za-z0-9]+$/.test(packageId) || !/^[A-Za-z0-9]+$/.test(code)) return null;
  return `https://t.me/${bot}?start=${packageId}-${code}`;
}
