import { describe, expect, it } from "vitest";
import { freeParts, paidParts, partOffers, type OfferInput } from "./part-offer";

const base: OfferInput = {
  limited: true,
  telegramNeeded: false,
  freePracticeByPart: { "1.1": 0, "1.2": 0, "2": 1, "3": 0 },
  practiceLeftByPart: { "1.1": 0, "1.2": 0, "2": 1, "3": 0 },
  partTestsLeft: { "1.1": 0, "1.2": 0, "2": 0, "3": 0 },
  planChecksLeft: 0,
  access: { practicePerDay: null, practiceUnlimited: false },
};

describe("partOffers", () => {
  it("free Part 2, the others paid", () => {
    const offers = partOffers(base)!;
    expect(offers["2"]).toEqual({ kind: "free", left: 1, perDay: 1 });
    expect(offers["1.1"]).toEqual({ kind: "paid" });
    expect(freeParts(offers)).toEqual(["2"]);
    expect(paidParts(offers)).toEqual(["1.1", "1.2", "3"]);
  });

  it("used today once the free answer is spent", () => {
    const offers = partOffers({ ...base, practiceLeftByPart: { ...base.practiceLeftByPart, "2": 0 } })!;
    expect(offers["2"]).toEqual({ kind: "used", perDay: 1 });
    expect(freeParts(offers)).toEqual(["2"]);
  });

  it("waits for Telegram under the Telegram rule (the summary's left is 0 then)", () => {
    const offers = partOffers({ ...base, telegramNeeded: true, practiceLeftByPart: { ...base.practiceLeftByPart, "2": 0 } })!;
    expect(offers["2"]).toEqual({ kind: "telegram", perDay: 1 });
  });

  it("open for an unlimited account or with limits off", () => {
    expect(partOffers({ ...base, access: { practicePerDay: null, practiceUnlimited: true } })!["1.1"]).toEqual({ kind: "open" });
    expect(partOffers({ ...base, limited: false })!["3"]).toEqual({ kind: "open" });
  });

  it("no per-part offer for an account with its own total", () => {
    expect(partOffers({ ...base, access: { practicePerDay: 3, practiceUnlimited: false } })).toBeNull();
  });

  it("all paid when nothing is free", () => {
    const offers = partOffers({ ...base, freePracticeByPart: { "1.1": 0, "1.2": 0, "2": 0, "3": 0 } })!;
    expect(freeParts(offers)).toEqual([]);
    expect(paidParts(offers)).toHaveLength(4);
  });

  it("the subscription's checks open every part, after today's free ones; the owner's gift opens its own part", () => {
    const plan = partOffers({ ...base, planChecksLeft: 7 })!;
    expect(plan["3"]).toEqual({ kind: "has", left: 7, plan: true });
    expect(plan["2"].kind).toBe("free"); // today's free one goes first
    expect(partOffers({ ...base, planChecksLeft: 7, practiceLeftByPart: { ...base.practiceLeftByPart, "2": 0 } })!["2"]).toEqual({ kind: "has", left: 7, plan: true });
    const gift = partOffers({ ...base, partTestsLeft: { "1.1": 0, "1.2": 0, "2": 0, "3": 2 } })!;
    expect(gift["3"]).toEqual({ kind: "has", left: 2, plan: false });
    expect(gift["1.1"]).toEqual({ kind: "paid" });
    // Both: the subscription's number is one for all parts, so a gift for one part does not raise it.
    const both = partOffers({ ...base, planChecksLeft: 7, partTestsLeft: { "1.1": 2, "1.2": 0, "2": 0, "3": 0 } })!;
    expect(both["1.1"]).toEqual({ kind: "has", left: 7, plan: true });
    expect(both["3"]).toEqual({ kind: "has", left: 7, plan: true });
  });
});
