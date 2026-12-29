import { describe, expect, it } from "vitest";
import { streakDays, streakWeek } from "./streak";

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

describe("streak", () => {
  it("counts days in a row ending today", () => {
    const now = at(2026, 12, 29, 20);
    expect(streakDays({ a: at(2026, 12, 29, 9) }, now)).toBe(1);
    expect(streakDays({ a: at(2026, 12, 27), b: at(2026, 12, 28), c: at(2026, 12, 29) }, now)).toBe(3);
    expect(streakDays({ a: at(2026, 12, 26), b: at(2026, 12, 28), c: at(2026, 12, 29) }, now)).toBe(2); // the 27th is missing
    expect(streakDays({ a: at(2026, 12, 28) }, now)).toBe(0); // nothing today
    expect(streakDays({}, now)).toBe(0);
  });
  it("the week row: today and the next four, Uzbek short names", () => {
    // 29 Dec 2026 is a Tuesday.
    expect(streakWeek(at(2026, 12, 29))).toEqual([
      { label: "Se", today: true },
      { label: "Ch", today: false },
      { label: "Pa", today: false },
      { label: "Ju", today: false },
      { label: "Sh", today: false },
    ]);
  });
});
