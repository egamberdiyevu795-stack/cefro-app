import { describe, expect, it } from "vitest";
import { normaliseCardNumber, normaliseHolder } from "./payment-card";

describe("payment card (Admin → Payments)", () => {
  it("keeps 16 digits, spaces and dashes taken out", () => {
    expect(normaliseCardNumber("1111 2222 3333 4444")).toBe("1111222233334444");
    expect(normaliseCardNumber("1111-2222-3333-4444")).toBe("1111222233334444");
    expect(normaliseCardNumber("1111 2222 3333")).toBeNull();
    expect(normaliseCardNumber(1111222233334444)).toBeNull();
  });
  it("keeps a plain holder name, never markup", () => {
    expect(normaliseHolder("  Ali   Valiyev ")).toBe("Ali Valiyev");
    expect(normaliseHolder("<b>x</b>")).toBeNull();
    expect(normaliseHolder("A")).toBeNull();
  });
});
