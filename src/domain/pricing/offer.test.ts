import { describe, expect, it } from "vitest";
import { PRICING, PRICING_PACKAGES, type PricingConfig } from "@/config/pricing";
import { cleanBotUsername, defaultPackageId, formatSom, offerActive, offerEndDate, packageViews, telegramHref, userCode } from "./offer";

const BEFORE = Date.parse("2026-11-30T12:00:00+05:00");
const LAST_SECOND = Date.parse("2026-12-31T23:59:59+05:00");
const AFTER = Date.parse("2027-01-01T00:00:00+05:00");
const byId = (views: ReturnType<typeof packageViews>, id: string) => views.find((v) => v.id === id);

describe("the packages (placeholder config)", () => {
  it("has the three packages of the plan", () => {
    expect(PRICING_PACKAGES.map((p) => [p.id, p.name, p.mocks, p.price, p.laterPrice, p.firstPurchaseOnly, p.recommended])).toEqual([
      ["sinov", "Sinov", 1, 4900, 10000, true, false],
      ["tezkor", "Tezkor", 5, 39900, 50000, false, true],
      ["jiddiy", "Jiddiy", 10, 69900, 90000, false, false],
    ]);
    expect(PRICING.botUsername).toBe("");
  });

  it("makes the price per mock cheaper (or equal) with the bigger paid package, now and later", () => {
    for (const offer of [true, false]) {
      const paid = packageViews({ now: offer ? BEFORE : AFTER, purchased: true }).map((v) => v.perMock);
      expect(paid.every((x, i) => i === 0 || x <= paid[i - 1])).toBe(true);
    }
  });
});

describe("offerActive / offerEndDate", () => {
  it("is on up to the last second of the end day in Tashkent, off after", () => {
    expect(offerActive(BEFORE)).toBe(true);
    expect(offerActive(LAST_SECOND)).toBe(true);
    expect(offerActive(AFTER)).toBe(false);
  });
  it("treats an unreadable end date as over, and reads the day from the config", () => {
    expect(offerActive(BEFORE, { offerEndsAt: "soon" })).toBe(false);
    expect(offerEndDate()).toEqual({ year: 2026, month: 12, day: 31 });
    expect(offerEndDate({ offerEndsAt: "soon" })).toBeNull();
  });
});

describe("packageViews", () => {
  it("while the offer runs: offer prices, later prices to cross out, per mock", () => {
    const views = packageViews({ now: BEFORE, purchased: false });
    expect(views.map((v) => v.id)).toEqual(["sinov", "tezkor", "jiddiy"]);
    expect(byId(views, "tezkor")).toMatchObject({ price: 39900, laterPrice: 50000, perMock: 7980, recommended: true });
    expect(byId(views, "sinov")).toMatchObject({ price: 4900, laterPrice: 10000, perMock: 4900 });
    expect(byId(views, "jiddiy")).toMatchObject({ price: 69900, laterPrice: 90000, perMock: 6990 });
  });

  it("after the offer: the later prices ARE the prices and nothing is crossed out", () => {
    const views = packageViews({ now: AFTER, purchased: false });
    expect(views.map((v) => [v.id, v.price])).toEqual([["sinov", 10000], ["tezkor", 50000], ["jiddiy", 90000]]);
    expect(views.every((v) => v.laterPrice === null)).toBe(true);
    expect(byId(views, "tezkor")?.perMock).toBe(10000);
  });

  it("hides Sinov after the first purchase, before and after the offer", () => {
    for (const now of [BEFORE, AFTER]) expect(packageViews({ now, purchased: true }).map((v) => v.id)).toEqual(["tezkor", "jiddiy"]);
  });

  it("selects Tezkor (the recommended one) by default, else the first shown", () => {
    expect(defaultPackageId(packageViews({ now: BEFORE, purchased: false }))).toBe("tezkor");
    expect(defaultPackageId(packageViews({ now: BEFORE, purchased: true }))).toBe("tezkor");
    const config: PricingConfig = { ...PRICING, packages: PRICING_PACKAGES.map((p) => ({ ...p, recommended: false })) };
    expect(defaultPackageId(packageViews({ now: BEFORE, purchased: true, config }))).toBe("tezkor");
    expect(defaultPackageId([])).toBeUndefined();
  });

  it("follows a changed config (names and prices live only there)", () => {
    const config: PricingConfig = {
      ...PRICING,
      packages: [{ id: "x", name: "Boshqa", mocks: 2, price: 1000, laterPrice: 3000, firstPurchaseOnly: false, recommended: true }],
    };
    expect(packageViews({ now: BEFORE, purchased: false, config })).toEqual([
      { id: "x", name: "Boshqa", mocks: 2, price: 1000, perMock: 500, laterPrice: 3000, recommended: true },
    ]);
  });
});

describe("telegramHref", () => {
  it("opens the bot with the package and the user code", () => {
    expect(telegramHref("cefro_bot", "tezkor", "ab12cd34")).toBe("https://t.me/cefro_bot?start=tezkor-ab12cd34");
    expect(telegramHref("@cefro_bot", "sinov", "guest")).toBe("https://t.me/cefro_bot?start=sinov-guest");
  });
  it("is null (button disabled, never a broken link) while the bot is empty or not a username", () => {
    for (const bot of ["", "  ", "@", "a b", "bot", "x".repeat(40), "bad/../path", "cefro_bot?x=1"]) expect(telegramHref(bot, "tezkor", "ab12cd34")).toBeNull();
    expect(telegramHref(PRICING.botUsername, "tezkor", "ab12cd34")).toBeNull();
    expect(cleanBotUsername(" @cefro_bot ")).toBe("cefro_bot");
  });
  it("refuses a package id or code that could break the link", () => {
    expect(telegramHref("cefro_bot", "a&b", "ab12cd34")).toBeNull();
    expect(telegramHref("cefro_bot", "tezkor", "a b")).toBeNull();
  });
});

describe("userCode / formatSom", () => {
  it("is a short prefix of the id, never the whole id; 'guest' without one", () => {
    expect(userCode("3f2a9c1e-1111-4222-8333-444455556666")).toBe("3f2a9c1e");
    expect(userCode(null)).toBe("guest");
    expect(userCode("")).toBe("guest");
  });
  it("groups thousands with a no-break space", () => {
    expect(formatSom(39900)).toBe("39 900");
    expect(formatSom(4900)).toBe("4 900");
    expect(formatSom(500)).toBe("500");
  });
});
