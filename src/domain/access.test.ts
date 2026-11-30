import { describe, expect, it } from "vitest";
import {
  applyAccessChange,
  DEFAULT_ACCESS_SETTINGS,
  describeChange,
  mocksLeft,
  NO_EXTRA_ACCESS,
  normaliseTelegram,
  parseAccessChange,
  parseAmount,
  practiceLeftToday,
  retriesLeft,
  settingsFromRows,
  uzDayStart,
} from "./access";

const S = { freeMocks: 1, freePracticePerDay: 3, supportTelegram: "eu_o5", freeRetries: 1, retriesPerMock: 1 };

describe("mocks and practice left", () => {
  it("mocks: free + given − started, never below zero; unlimited wins", () => {
    expect(mocksLeft(S, NO_EXTRA_ACCESS, 0)).toBe(1);
    expect(mocksLeft(S, { ...NO_EXTRA_ACCESS, mocksGranted: 5 }, 2)).toBe(4);
    expect(mocksLeft(S, NO_EXTRA_ACCESS, 3)).toBe(0);
    expect(mocksLeft(S, { ...NO_EXTRA_ACCESS, mocksUnlimited: true }, 99)).toBe("unlimited");
  });

  it("practice: the account's own number replaces the free one; unlimited wins", () => {
    expect(practiceLeftToday(S, NO_EXTRA_ACCESS, 1)).toBe(2);
    expect(practiceLeftToday(S, NO_EXTRA_ACCESS, 7)).toBe(0);
    expect(practiceLeftToday(S, { ...NO_EXTRA_ACCESS, practicePerDay: 10 }, 7)).toBe(3);
    expect(practiceLeftToday(S, { ...NO_EXTRA_ACCESS, practicePerDay: 0 }, 0)).toBe(0);
    expect(practiceLeftToday(S, { ...NO_EXTRA_ACCESS, practiceUnlimited: true }, 50)).toBe("unlimited");
  });

  it("retries: free + per started mock + given − sent, never below zero; unlimited wins", () => {
    expect(retriesLeft(S, NO_EXTRA_ACCESS, 0, 0)).toBe(1);
    expect(retriesLeft(S, NO_EXTRA_ACCESS, 2, 1)).toBe(2);
    expect(retriesLeft(S, { ...NO_EXTRA_ACCESS, retriesGranted: 4 }, 1, 2)).toBe(4);
    expect(retriesLeft(S, NO_EXTRA_ACCESS, 0, 5)).toBe(0);
    expect(retriesLeft({ ...S, freeRetries: 0, retriesPerMock: 0 }, NO_EXTRA_ACCESS, 3, 0)).toBe(0);
    expect(retriesLeft(S, { ...NO_EXTRA_ACCESS, retriesUnlimited: true }, 0, 99)).toBe("unlimited");
  });

  it("a day starts at midnight in Tashkent (UTC+5)", () => {
    expect(uzDayStart(new Date("2026-11-30T18:59:00Z")).toISOString()).toBe("2026-11-29T19:00:00.000Z");
    expect(uzDayStart(new Date("2026-11-30T19:00:00Z")).toISOString()).toBe("2026-11-30T19:00:00.000Z");
  });
});

describe("settings", () => {
  it("missing or broken rows fall back to the defaults", () => {
    expect(settingsFromRows([])).toEqual(DEFAULT_ACCESS_SETTINGS);
    expect(settingsFromRows([{ key: "free_mocks", value: "2" }, { key: "free_practice_per_day", value: "-1" }, { key: "support_telegram", value: "@cefro_help" }])).toEqual({
      freeMocks: 2,
      freePracticePerDay: DEFAULT_ACCESS_SETTINGS.freePracticePerDay,
      supportTelegram: "cefro_help",
      freeRetries: DEFAULT_ACCESS_SETTINGS.freeRetries,
      retriesPerMock: DEFAULT_ACCESS_SETTINGS.retriesPerMock,
    });
    expect(settingsFromRows([{ key: "free_retries", value: "0" }, { key: "retries_per_mock", value: "4" }])).toMatchObject({ freeRetries: 0, retriesPerMock: 4 });
  });

  it("amounts are whole numbers 0–1000; Telegram usernames in any usual form", () => {
    expect([parseAmount("5"), parseAmount(0), parseAmount("1.5"), parseAmount(""), parseAmount(1001)]).toEqual([5, 0, null, null, null]);
    expect(["@eu_o5", "eu_o5", "https://t.me/eu_o5", "t.me/eu_o5/"].map(normaliseTelegram)).toEqual(["eu_o5", "eu_o5", "eu_o5", "eu_o5"]);
    expect([normaliseTelegram("ab"), normaliseTelegram("bad name"), normaliseTelegram(5)]).toEqual([null, null, null]);
  });
});

describe("one change on the admin panel", () => {
  it("is parsed strictly", () => {
    expect(parseAccessChange({ addMocks: 5 })).toEqual({ change: { addMocks: 5 } });
    expect(parseAccessChange({ practicePerDay: null, practiceUnlimited: true })).toEqual({ change: { practicePerDay: null, practiceUnlimited: true } });
    expect(parseAccessChange({ addRetries: 4, retriesUnlimited: false })).toEqual({ change: { addRetries: 4, retriesUnlimited: false } });
    expect(parseAccessChange({ addRetries: 0 })).toHaveProperty("problem");
    expect(parseAccessChange({ addRetries: 2.5 })).toHaveProperty("problem");
    expect(parseAccessChange({ retriesUnlimited: 1 })).toHaveProperty("problem");
    expect(parseAccessChange({ addMocks: 0 })).toHaveProperty("problem");
    expect(parseAccessChange({ addMocks: 1.5 })).toHaveProperty("problem");
    expect(parseAccessChange({ mocksUnlimited: "yes" })).toHaveProperty("problem");
    expect(parseAccessChange({})).toHaveProperty("problem");
    expect(parseAccessChange(null)).toHaveProperty("problem");
  });

  it("taking mocks back never goes below zero; unset fields stay", () => {
    const access = { ...NO_EXTRA_ACCESS, mocksGranted: 2, practicePerDay: 5 };
    expect(applyAccessChange(access, { addMocks: -5 })).toEqual({ ...access, mocksGranted: 0 });
    expect(applyAccessChange(access, { practicePerDay: null })).toEqual({ ...access, practicePerDay: null });
    expect(describeChange({ addMocks: 5, practiceUnlimited: true })).toBe("+5 mock, cheksiz mashq yoqildi");
    expect(applyAccessChange({ ...access, retriesGranted: 1 }, { addRetries: -3 })).toEqual({ ...access, retriesGranted: 0 });
    expect(applyAccessChange(access, { retriesUnlimited: true })).toEqual({ ...access, retriesUnlimited: true });
    expect(describeChange({ addRetries: 4 })).toBe("+4 qayta urinish");
    expect(describeChange({ retriesUnlimited: false })).toBe("cheksiz qayta urinish o’chirildi");
  });
});
