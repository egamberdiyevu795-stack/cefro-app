import { describe, expect, it } from "vitest";
import { accessRequestUrl, parseStartText } from "./telegram";

describe("parseStartText", () => {
  it("reads a purchase from the paywall", () => {
    expect(parseStartText("/start oylik-ab12cd34")).toEqual({ kind: "purchase", packageId: "oylik", userCode: "ab12cd34" });
  });
  it("reads an access request", () => {
    expect(parseStartText("/start access-AB12cd34")).toEqual({ kind: "access", userCode: "ab12cd34" });
    expect(parseStartText("/start@Cefrobot access-ab12cd34")).toEqual({ kind: "access", userCode: "ab12cd34" });
  });
  it("treats anything else as none", () => {
    expect(parseStartText("/start")).toEqual({ kind: "none" });
    expect(parseStartText("/start nonsense-ab12cd34")).toEqual({ kind: "none" });
    // The old mock packages (before the one plan, 11 Dec) are no longer sold.
    expect(parseStartText("/start tezkor-ab12cd34")).toEqual({ kind: "none" });
    expect(parseStartText("/start access-123")).toEqual({ kind: "none" });
    expect(parseStartText("salom")).toEqual({ kind: "none" });
  });
});

describe("accessRequestUrl", () => {
  it("builds the bot link", () => {
    expect(accessRequestUrl("Cefrobot", "ab12cd34")).toBe("https://t.me/Cefrobot?start=access-ab12cd34");
  });
});
