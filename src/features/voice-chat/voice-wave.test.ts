import { describe, expect, it } from "vitest";
import { QUIET_ENDS_MS, clock, freshEar, hear, loudness, smooth, toBars, turnOver, wordsSaid } from "./voice-wave";

describe("the sound", () => {
  it("hears silence as 0 and rises faster than it falls", () => {
    expect(loudness(new Uint8Array(64).fill(128))).toBe(0);
    expect(loudness(new Uint8Array(64).fill(255))).toBe(1);
    expect(smooth(0, 1)).toBeGreaterThan(1 - smooth(1, 0));
  });
  it("shows the time like 0:42", () => expect(clock(42_900)).toBe("0:42"));
});

describe("the conversation", () => {
  it("hands-free: silence before speaking never ends the turn, a short pause does not, a long one does", () => {
    let ear = hear(freshEar(), 0, 60_000);
    expect(turnOver(ear)).toBe(false);
    ear = hear(ear, 0.5, 100);
    ear = hear(ear, 0, QUIET_ENDS_MS - 100);
    expect(turnOver(ear)).toBe(false);
    ear = hear(hear(ear, 0.5, 100), 0, QUIET_ENDS_MS);
    expect(turnOver(ear)).toBe(true);
  });
  it("lights the caption's words from the first to the last", () => {
    const words = ["Men", "bugun", "gapirdim"];
    expect([0, 0.5, 1].map((part) => wordsSaid(words, part))).toEqual([1, 2, 3]);
    expect(wordsSaid([], 0.5)).toBe(0);
  });
  it("makes the voice message's bars from any number of levels", () => {
    for (const levels of [[], [0.5], Array.from({ length: 900 }, (_, i) => i / 900)]) {
      const bars = toBars(levels);
      expect(bars).toHaveLength(28);
      expect(bars.every((b) => b >= 0.12 && b <= 1)).toBe(true);
    }
  });
});
