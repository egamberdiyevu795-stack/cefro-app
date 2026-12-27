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
  partTestsLeft,
  NO_PRACTICE_USED,
  perPart,
  practiceLeftForPart,
  practiceLeftToday,
  practicePerDay,
  newStudentMocks,
  settingsFromRows,
  uzDayStart,
} from "./access";

const S = { freeMocks: 1, freePracticeByPart: perPart(() => 3), freeRetries: 0, inviteEvery: 5, supportTelegram: "eu_o5", newStudentFreeMockFrom: null, dayPlan: true };
/** `total` answers today, all of them Part 2. */
const used = (total: number) => ({ total, byPart: { ...NO_PRACTICE_USED.byPart, "2": total } });

describe("mocks and practice left", () => {
  it("mocks: free + given − started, never below zero; unlimited wins", () => {
    expect(mocksLeft(S, NO_EXTRA_ACCESS, 0)).toBe(1);
    expect(mocksLeft(S, { ...NO_EXTRA_ACCESS, mocksGranted: 5 }, 2)).toBe(4);
    expect(mocksLeft(S, NO_EXTRA_ACCESS, 3)).toBe(0);
    expect(mocksLeft(S, { ...NO_EXTRA_ACCESS, mocksUnlimited: true }, 99)).toBe("unlimited");
  });

  it("practice: the account's own number (one total for any part) replaces the free ones; unlimited wins", () => {
    expect(practiceLeftForPart(S, NO_EXTRA_ACCESS, used(1), "2")).toBe(2);
    expect(practiceLeftForPart(S, NO_EXTRA_ACCESS, used(7), "2")).toBe(0);
    expect(practiceLeftForPart(S, { ...NO_EXTRA_ACCESS, practicePerDay: 10 }, used(7), "2")).toBe(3);
    expect(practiceLeftForPart(S, { ...NO_EXTRA_ACCESS, practicePerDay: 10 }, used(7), "1.1")).toBe(3);
    expect(practiceLeftForPart(S, { ...NO_EXTRA_ACCESS, practicePerDay: 0 }, NO_PRACTICE_USED, "3")).toBe(0);
    expect(practiceLeftForPart(S, { ...NO_EXTRA_ACCESS, practiceUnlimited: true }, used(50), "2")).toBe("unlimited");
  });

  it("practice: the free numbers are per part, each counted on its own (Part 1.1 free, Part 1.2 not)", () => {
    const s = { ...S, freePracticeByPart: { "1.1": 1, "1.2": 0, "2": 2, "3": 0 } };
    expect(practiceLeftForPart(s, NO_EXTRA_ACCESS, NO_PRACTICE_USED, "1.1")).toBe(1);
    expect(practiceLeftForPart(s, NO_EXTRA_ACCESS, NO_PRACTICE_USED, "1.2")).toBe(0);
    // Two Part 2 answers today use up Part 2 only.
    expect(practiceLeftForPart(s, NO_EXTRA_ACCESS, used(2), "2")).toBe(0);
    expect(practiceLeftForPart(s, NO_EXTRA_ACCESS, used(2), "1.1")).toBe(1);
    expect(practicePerDay(s, NO_EXTRA_ACCESS)).toBe(3);
    expect(practiceLeftToday(s, NO_EXTRA_ACCESS, used(2))).toBe(1);
  });

  it("a day starts at midnight in Tashkent (UTC+5)", () => {
    expect(uzDayStart(new Date("2026-11-30T18:59:00Z")).toISOString()).toBe("2026-11-29T19:00:00.000Z");
    expect(uzDayStart(new Date("2026-11-30T19:00:00Z")).toISOString()).toBe("2026-11-30T19:00:00.000Z");
  });
});

describe("settings", () => {
  it("a part not saved yet takes the old one-number setting; a saved part keeps its own", () => {
    expect(settingsFromRows([{ key: "free_practice_per_day", value: "2" }, { key: "free_practice_1_2", value: "0" }]).freePracticeByPart).toEqual({ "1.1": 2, "1.2": 0, "2": 2, "3": 2 });
  });

  it("missing or broken rows fall back to the defaults", () => {
    expect(settingsFromRows([])).toEqual(DEFAULT_ACCESS_SETTINGS);
    expect(settingsFromRows([{ key: "free_mocks", value: "2" }, { key: "free_practice_per_day", value: "-1" }, { key: "support_telegram", value: "@cefro_help" }])).toEqual({
      freeMocks: 2,
      freePracticeByPart: DEFAULT_ACCESS_SETTINGS.freePracticeByPart,
      freeRetries: DEFAULT_ACCESS_SETTINGS.freeRetries,
      inviteEvery: DEFAULT_ACCESS_SETTINGS.inviteEvery,
      supportTelegram: "cefro_help",
      newStudentFreeMockFrom: null,
      dayPlan: true,
    });
  });

  it("the daily plan is on unless the owner saved it off", () => {
    expect(settingsFromRows([{ key: "day_plan", value: "0" }]).dayPlan).toBe(false);
    expect(settingsFromRows([{ key: "day_plan", value: "1" }]).dayPlan).toBe(true);
    expect(settingsFromRows([{ key: "day_plan", value: "x" }]).dayPlan).toBe(true);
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
    expect(parseAccessChange({ practicePerDay: null, practiceUnlimited: false })).toEqual({ change: { practicePerDay: null, practiceUnlimited: false } });
    // Numbers only: unlimited can be switched off, never on.
    for (const key of ["mocksUnlimited", "practiceUnlimited", "retriesUnlimited"]) expect(parseAccessChange({ [key]: true })).toHaveProperty("problem");
    expect(parseAccessChange({ addRetries: 4, retriesUnlimited: false })).toEqual({ change: { addRetries: 4, retriesUnlimited: false } });
    expect(parseAccessChange({ addRetries: 0 })).toHaveProperty("problem");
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
    expect(describeChange({ addRetries: 4, retriesUnlimited: true })).toBe("+4 qayta urinish, cheksiz qayta urinish yoqildi");
  });
});

describe("the new-student free mock (off until the owner switches it on)", () => {
  it("only accounts made from the moment it was switched on get one", () => {
    const on = { newStudentFreeMockFrom: "2027-01-05T10:00:00.000Z" };
    expect(newStudentMocks({ newStudentFreeMockFrom: null }, new Date("2027-02-01"))).toBe(0);
    expect(newStudentMocks(on, new Date("2027-01-05T09:59:59Z"))).toBe(0);
    expect(newStudentMocks(on, new Date("2027-01-05T10:00:00Z"))).toBe(1);
    expect(newStudentMocks(on, null)).toBe(0);
  });
  it("is read back from its settings row; empty or broken = off", () => {
    expect(settingsFromRows([{ key: "new_student_free_mock_from", value: "2027-01-05T10:00:00.000Z" }]).newStudentFreeMockFrom).toBe("2027-01-05T10:00:00.000Z");
    expect(settingsFromRows([{ key: "new_student_free_mock_from", value: "" }]).newStudentFreeMockFrom).toBeNull();
    expect(settingsFromRows([{ key: "new_student_free_mock_from", value: "soon" }]).newStudentFreeMockFrom).toBeNull();
  });
});

describe("single-part tests in an admin change", () => {
  it("accepts one part and a whole number, refuses anything else", () => {
    expect(parseAccessChange({ addPartTests: { part: "2", n: 1 } })).toEqual({ change: { addPartTests: { part: "2", n: 1 } } });
    expect(parseAccessChange({ addPartTests: { part: "4", n: 1 } })).toHaveProperty("problem");
    expect(parseAccessChange({ addPartTests: { part: "2", n: 0 } })).toHaveProperty("problem");
    expect(parseAccessChange({ addPartTests: { part: "2", n: 1.5 } })).toHaveProperty("problem");
    expect(parseAccessChange({ addPartTests: null })).toHaveProperty("problem");
  });
  it("changes only that part and never goes below zero; left = given − used", () => {
    const next = applyAccessChange(NO_EXTRA_ACCESS, { addPartTests: { part: "3", n: 2 } });
    expect(next.partTestsGranted).toEqual({ "1.1": 0, "1.2": 0, "2": 0, "3": 2 });
    expect(applyAccessChange(next, { addPartTests: { part: "3", n: -5 } }).partTestsGranted["3"]).toBe(0);
    expect(partTestsLeft(next, { "1.1": 0, "1.2": 0, "2": 0, "3": 3 })["3"]).toBe(0);
  });
});
