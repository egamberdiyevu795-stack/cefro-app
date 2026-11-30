import { describe, expect, it } from "vitest";
import { PRICING, PRICING_PACKAGES, type PricingConfig } from "@/config/pricing";
import { cleanBotUsername, defaultPackageId, formatSom, offerActive, offerEndDate, packageViews, perMockGoesDown, telegramHref, userCode } from "./offer";

const BEFORE = Date.parse("2026-11-30T12:00:00+05:00");
const LAST_SECOND = Date.parse("2026-12-31T23:59:59+05:00");
const AFTER = Date.parse("2027-01-01T00:00:00+05:00");
const byId = (views: ReturnType<typeof packageViews>, id: string) => views.find((v) => v.id === id);

describe("the packages", () => {
  it("has the one-time trial and the three packages of the plan, and the Cefrobot bot", () => {
    expect(PRICING_PACKAGES.map((p) => [p.id, p.group, p.mocks, p.price, p.laterPrice, p.firstPurchaseOnly, p.recommended])).toEqual([
      ["sinov", "trial", 1, 4900, null, true, false],
      ["bitta", "package", 1, 9900, null, false, false],
      ["tezkor", "package", 5, 39900, 50000, false, true],
      ["jiddiy", "package", 10, 69900, 90000, false, false],
    ]);
    expect(PRICING.botUsername).toBe("Cefrobot");
    expect(PRICING.offerEndsAt.startsWith("2026-12-31")).toBe(true);
  });

  it("inside the Paketlar group the price per mock goes down: 9 900 → 7 980 → 6 990", () => {
    const views = packageViews({ now: BEFORE, purchased: false });
    expect(views.filter((v) => v.group === "package").map((v) => v.perMock)).toEqual([9900, 7980, 6990]);
    expect(perMockGoesDown(views)).toBe(true);
  });

  it("perMockGoesDown catches a package that is not cheaper per mock than a smaller one", () => {
    const config: PricingConfig = {
      ...PRICING,
      packages: [
        { id: "a", name: "A", group: "package", mocks: 1, price: 9000, laterPrice: null, firstPurchaseOnly: false, recommended: false },
        { id: "b", name: "B", group: "package", mocks: 5, price: 45000, laterPrice: null, firstPurchaseOnly: false, recommended: true },
      ],
    };
    expect(perMockGoesDown(packageViews({ now: BEFORE, purchased: false, config }))).toBe(false);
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
  it("while the offer runs: offer prices, later prices to cross out (none for the trial and 1 ta mock), per mock", () => {
    const views = packageViews({ now: BEFORE, purchased: false });
    expect(views.map((v) => v.id)).toEqual(["sinov", "bitta", "tezkor", "jiddiy"]);
    expect(byId(views, "tezkor")).toMatchObject({ price: 39900, laterPrice: 50000, perMock: 7980, recommended: true });
    expect(byId(views, "sinov")).toMatchObject({ group: "trial", price: 4900, laterPrice: null, perMock: 4900 });
    expect(byId(views, "bitta")).toMatchObject({ price: 9900, laterPrice: null, perMock: 9900 });
    expect(byId(views, "jiddiy")).toMatchObject({ price: 69900, laterPrice: 90000, perMock: 6990 });
  });

  it("after the offer: the later prices ARE the prices, a package without one keeps its price, nothing is crossed out", () => {
    const views = packageViews({ now: AFTER, purchased: false });
    expect(views.map((v) => [v.id, v.price])).toEqual([["sinov", 4900], ["bitta", 9900], ["tezkor", 50000], ["jiddiy", 90000]]);
    expect(views.every((v) => v.laterPrice === null)).toBe(true);
  });

  it("hides the trial after the first purchase, before and after the offer", () => {
    for (const now of [BEFORE, AFTER]) expect(packageViews({ now, purchased: true }).map((v) => v.id)).toEqual(["bitta", "tezkor", "jiddiy"]);
  });

  it("selects Tezkor (the recommended one) by default, else the first shown", () => {
    expect(defaultPackageId(packageViews({ now: BEFORE, purchased: false }))).toBe("tezkor");
    expect(defaultPackageId(packageViews({ now: BEFORE, purchased: true }))).toBe("tezkor");
    const config: PricingConfig = { ...PRICING, packages: PRICING_PACKAGES.map((p) => ({ ...p, recommended: false })) };
    expect(defaultPackageId(packageViews({ now: BEFORE, purchased: true, config }))).toBe("bitta");
    expect(defaultPackageId([])).toBeUndefined();
  });

  it("follows a changed config (names and prices live only there)", () => {
    const config: PricingConfig = {
      ...PRICING,
      packages: [{ id: "x", name: "Boshqa", group: "package", mocks: 2, price: 1000, laterPrice: 3000, firstPurchaseOnly: false, recommended: true }],
    };
    expect(packageViews({ now: BEFORE, purchased: false, config })).toEqual([
      { id: "x", name: "Boshqa", group: "package", mocks: 2, price: 1000, perMock: 500, laterPrice: 3000, recommended: true },
    ]);
  });
});

describe("telegramHref", () => {
  it("opens the bot with the package and the user code", () => {
    expect(telegramHref("cefro_bot", "tezkor", "ab12cd34")).toBe("https://t.me/cefro_bot?start=tezkor-ab12cd34");
    expect(telegramHref("@cefro_bot", "sinov", "guest")).toBe("https://t.me/cefro_bot?start=sinov-guest");
  });
  it("opens Cefrobot with the package and user code; null (button disabled, never a broken link) for a bad username", () => {
    for (const bot of ["", "  ", "@", "a b", "bot", "x".repeat(40), "bad/../path", "cefro_bot?x=1"]) expect(telegramHref(bot, "tezkor", "ab12cd34")).toBeNull();
    expect(telegramHref(PRICING.botUsername, "tezkor", "ab12cd34")).toBe("https://t.me/Cefrobot?start=tezkor-ab12cd34");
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
