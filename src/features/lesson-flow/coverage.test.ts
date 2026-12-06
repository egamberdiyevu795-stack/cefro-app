import { describe, expect, it } from "vitest";
import { coverageText } from "./coverage";

describe("coverageText (review R5)", () => {
  it("counts seconds under a minute", () => {
    expect(coverageText(0)).toBe("0 soniya tayyor");
    expect(coverageText(15)).toBe("15 soniya tayyor");
    expect(coverageText(59)).toBe("59 soniya tayyor");
  });
  it("switches to minutes from 60 seconds", () => {
    expect(coverageText(60)).toBe("1 daqiqa tayyor");
    expect(coverageText(70)).toBe("1 daqiqa 10 soniya tayyor");
    expect(coverageText(90)).toBe("1 daqiqa 30 soniya tayyor");
    expect(coverageText(120)).toBe("2 daqiqa tayyor");
  });
  it("rounds and never goes negative", () => {
    expect(coverageText(69.6)).toBe("1 daqiqa 10 soniya tayyor");
    expect(coverageText(-3)).toBe("0 soniya tayyor");
  });
});
