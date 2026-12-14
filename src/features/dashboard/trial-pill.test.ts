import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PRICING_COPY } from "@/content/copy/uz";
import { TrialPill } from "./TrialPill";

describe("Home: the free-trial pill (owner, 14 Dec)", () => {
  const html = renderToStaticMarkup(
    createElement(TrialPill, { daysLeft: 8, totalDays: 10, until: "20-dekabr", price: "19 000 so‘m", planDays: 30, mocks: 2, lessonsHref: "/lessons", pricingHref: "/pricing?manba=sinov-home" }),
  );

  it("says how many free days are left, with an arrow that shows it opens more", () => {
    expect(html).toContain(PRICING_COPY.trialPill(8));
    expect(html).toContain("Bepul sinov: yana 8 kun");
  });

  it("is a plain link to the plan screen before the page's scripts run", () => {
    expect(html).toMatch(/<a[^>]*href="\/pricing\?manba=sinov-home"[^>]*data-testid="trial-pill"/);
  });

  it("words the sheet: what is free until when, what happens after, the price", () => {
    expect(PRICING_COPY.trialSheetTitle(10)).toBe("10 kunlik bepul sinov");
    expect(PRICING_COPY.trialSheetOpen("20-dekabr")).toBe("Hamma darslar 20-dekabrgacha bepul ochiq.");
    expect(PRICING_COPY.trialSheetPrice("19 000 so‘m", 30, 2)).toBe("Davom ettirish: 30 kun — 19 000 so‘m (2 ta mock bilan).");
  });
});
