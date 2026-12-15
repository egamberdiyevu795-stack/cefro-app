import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/server/telegram/bot", () => ({ tellOwner: async () => true }));
import { isBillingRefusal } from "./billing-guard";

describe("AI billing refusal (15 Dec: Gemini 402 for a whole night)", () => {
  it("sees 402 on the error or anything it wraps", () => {
    expect(isBillingRefusal({ status: 402 })).toBe(true);
    expect(isBillingRefusal(new Error("wrapper", { cause: { status: 402 } }))).toBe(true);
    expect(isBillingRefusal(new Error("ApiError: 402 Payment Required"))).toBe(true);
  });
  it("does not pause for other failures", () => {
    expect(isBillingRefusal({ status: 429 })).toBe(false);
    expect(isBillingRefusal(new Error("timeout after 4020 ms"))).toBe(false);
    expect(isBillingRefusal(null)).toBe(false);
  });
});
