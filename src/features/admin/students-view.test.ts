import { describe, expect, it } from "vitest";
import { balanceSentence, describeChangeEnglish, shortDate, whoText } from "./students-view";

const aziza = { name: "Aziza Karimova", email: "aziza@example.com" };

describe("the confirmation sentence after a click", () => {
  it("says what was given and what the student has now", () => {
    expect(balanceSentence("mock", 1, aziza, 3)).toBe("Gave 1 full mock to Aziza Karimova (aziza@example.com). They now have 3 full mocks left.");
    expect(balanceSentence("retry", 1, { name: null, email: "b@example.com" }, 1)).toBe("Gave 1 retry to b@example.com. They now have 1 retry left.");
    expect(balanceSentence("mock", -1, aziza, 0)).toBe("Took back 1 full mock from Aziza Karimova (aziza@example.com). They now have 0 full mocks left.");
  });

  it("names the student the way the card does", () => {
    expect(whoText(aziza)).toBe("Aziza Karimova (aziza@example.com)");
    expect(whoText({ name: null, email: "b@example.com" })).toBe("b@example.com");
  });
});

describe("dates and the change log", () => {
  it("shows Tashkent time", () => {
    expect(shortDate("2026-12-07T20:30:00Z")).toBe("8 Dec 2026"); // already the 8th in Tashkent
  });
  it("describes changes in plain English", () => {
    expect(describeChangeEnglish({ addMocks: 1 })).toBe("+1 full mock");
    expect(describeChangeEnglish({ addRetries: -2 })).toBe("−2 retries");
    expect(describeChangeEnglish({ addMocks: 1, reason: "invite" })).toBe("+1 full mock (invite reward)");
    expect(describeChangeEnglish({ accessManager: true })).toBe("made access manager");
  });
});
