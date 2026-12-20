import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { TRIAL_COPY, planTrialReminder, trialButtons, trialReminderText } from "./trial-reminders";

// Owner, 15 Dec. Launch accounts (before 11 Dec 15:00 Tashkent) all end their trial on 21 Dec 15:00 Tashkent.
const created = new Date("2026-12-09T10:00:00Z");
const at8 = (day: string) => new Date(`${day}T03:05:00Z`); // 08:05 Tashkent
const progress = (lessonAt: number | null) =>
  JSON.stringify({ done: { "speaking-intro": 1, ...(lessonAt ? { "part-2-lesson-0": lessonAt, "part-2-lesson-1": lessonAt } : {}) }, resume: {} });
const none = { sent: [], stopped: false };

describe("free trial ends: messages", () => {
  it("a 3-day trial (accounts from 21 Dec) gets no 2-days message, only the last-day one", () => {
    const short = new Date("2026-12-22T10:00:00Z"); // trial ends 25 Dec 15:00 Tashkent
    const lesson = progress(at8("2026-12-23").getTime() - 3_600_000);
    expect(planTrialReminder({ createdAt: short, planUntil: null, lessonProgress: lesson }, none, at8("2026-12-23"))).toBeNull();
    expect(planTrialReminder({ createdAt: short, planUntil: null, lessonProgress: lesson }, none, at8("2026-12-25"))).toEqual({ kind: "last-day-active", lessons: 2 });
  });
  it("2 days before, only to a student active in the last 7 days, with how many lessons they did", () => {
    const now = at8("2026-12-19");
    expect(planTrialReminder({ createdAt: created, planUntil: null, lessonProgress: progress(now.getTime() - 86_400_000) }, none, now)).toEqual({ kind: "two-days", lessons: 2 });
    expect(planTrialReminder({ createdAt: created, planUntil: null, lessonProgress: progress(null) }, none, now)).toBeNull();
    expect(planTrialReminder({ createdAt: created, planUntil: null, lessonProgress: progress(now.getTime() - 86_400_000) }, { sent: ["two-days"], stopped: false }, now)).toBeNull();
    expect(planTrialReminder({ createdAt: created, planUntil: null, lessonProgress: progress(null) }, none, at8("2026-12-20"))).toBeNull();
  });

  it("on the last day, to everyone: active and quiet get their own text; once", () => {
    const now = at8("2026-12-21");
    expect(planTrialReminder({ createdAt: created, planUntil: null, lessonProgress: progress(now.getTime() - 86_400_000) }, none, now)?.kind).toBe("last-day-active");
    expect(planTrialReminder({ createdAt: created, planUntil: null, lessonProgress: progress(null) }, none, now)?.kind).toBe("last-day-quiet");
    expect(planTrialReminder({ createdAt: created, planUntil: null, lessonProgress: progress(null) }, { sent: ["last-day-quiet"], stopped: false }, now)).toBeNull();
  });

  it("nothing for a paid plan, /stop, or after the trial ended", () => {
    const now = at8("2026-12-21");
    expect(planTrialReminder({ createdAt: created, planUntil: "2027-01-20T00:00:00.000Z", lessonProgress: null }, none, now)).toBeNull();
    expect(planTrialReminder({ createdAt: created, planUntil: null, lessonProgress: null }, { sent: [], stopped: true }, now)).toBeNull();
    expect(planTrialReminder({ createdAt: created, planUntil: null, lessonProgress: null }, none, at8("2026-12-22"))).toBeNull();
  });

  it("texts and buttons: continue the lesson for free first, prices second; the quiet student gets one lesson button", () => {
    expect(trialReminderText({ kind: "two-days", lessons: 5 })).toContain("Shu paytgacha 5 ta dars qildingiz");
    expect(trialReminderText({ kind: "last-day-quiet", lessons: 0 })).toContain("/stop");
    const two = trialButtons("two-days", "https://x/l", "https://x");
    expect(two.map((row) => row[0].text)).toEqual([TRIAL_COPY.continueButton, TRIAL_COPY.pricesButton]);
    expect(two[1][0].url).toBe("https://x/pricing?manba=sinov-bot");
    expect(trialButtons("last-day-quiet", "https://x/l", "https://x")).toHaveLength(1);
  });
});
