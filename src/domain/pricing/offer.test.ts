import { describe, expect, it } from "vitest";
import { PLAN, PRICING, TRIAL } from "@/config/pricing";
import { cleanBotUsername, formatSom, planEventProperties, pricingSource, telegramHref, userCode } from "./offer";

describe("the plan", () => {
  it("is one plan: 19 000 so’m, 30 days, 10 AI checks and 2 full mocks; 10 free days; the Cefrobot bot", () => {
    expect(PLAN).toEqual({ id: "oylik", name: "CEFRO 30 kun", price: 19000, days: 30, mocks: 2, checks: 10 });
    expect(TRIAL.days).toBe(3);
    expect(TRIAL.legacyDays).toBe(10);
    expect(Number.isFinite(Date.parse(TRIAL.startsAt))).toBe(true);
    expect(PRICING.botUsername).toBe("Cefrobot");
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

describe("purchase analytics", () => {
  it("names where the plan screen was opened from: the reason first, then the link, else direct", () => {
    expect(pricingSource("darslar", null)).toBe("lesson_locked");
    expect(pricingSource("mock", "footer")).toBe("mock_locked");
    expect(pricingSource("balans", undefined)).toBe("answer_locked");
    expect(pricingSource(null, "profil")).toBe("profile");
    expect(pricingSource(null, "darslar-banner")).toBe("lessons_banner");
    expect(pricingSource(null, "mock-natija")).toBe("mock_result");
    expect(pricingSource(null, "footer")).toBe("footer");
    expect(pricingSource(null, null)).toBe("direct");
    expect(pricingSource("toString", "constructor")).toBe("direct");
  });

  it("puts the real plan, price and currency on both purchase events", () => {
    expect(planEventProperties(PLAN)).toEqual({ package_id: "oylik", plan_name: PLAN.name, price: 19_000, currency: "UZS", days: 30, mocks: 2 });
  });
});
