import { describe, expect, it } from "vitest";
import { TRIAL } from "@/config/pricing";
import { ALWAYS_OPEN_LESSONS, PART_LESSONS, daysLeft, earnedMocks, extendPlan, finishedPart, lessonAccess, trialDays, trialEndsAt } from "./plan";
import { getLessonFlow } from "@/content/lesson-flow";

const LAUNCH = new Date(TRIAL.startsAt);
const DAY = 24 * 60 * 60 * 1000;
const at = (base: Date, days: number) => new Date(base.getTime() + days * DAY);

describe("trialEndsAt", () => {
  it("gives accounts made before the launch 10 days from the launch, not from their sign-up", () => {
    expect(trialEndsAt(new Date("2026-11-20T10:00:00Z"))).toEqual(at(LAUNCH, 10));
  });
  it("gives new accounts 10 days from their own sign-up", () => {
    const signUp = at(LAUNCH, 3);
    expect(trialEndsAt(signUp)).toEqual(at(signUp, 10));
  });
  it("uses the launch when the sign-up date is unknown", () => {
    expect(trialEndsAt(null)).toEqual(at(LAUNCH, 10));
  });
  it("gives accounts made from 21 Dec only 3 days; older ones keep 10", () => {
    const short = new Date(TRIAL.shortFrom);
    expect(trialEndsAt(short)).toEqual(at(short, 3));
    const justBefore = new Date(short.getTime() - 60_000);
    expect(trialEndsAt(justBefore)).toEqual(at(justBefore, 10));
    expect(trialDays(short)).toBe(3);
    expect(lessonAccess({ now: short, createdAt: short, planUntil: null, exempt: false }, false)).toMatchObject({ kind: "trial", daysLeft: 3, totalDays: 3 });
    expect(lessonAccess({ now: at(short, 3), createdAt: short, planUntil: null, exempt: false }, false)).toMatchObject({ kind: "locked" });
  });
});

describe("lessonAccess", () => {
  const signUp = at(LAUNCH, 1);
  it("is the trial with days left (rounded up) for 10 days", () => {
    expect(lessonAccess({ now: signUp, createdAt: signUp, planUntil: null, exempt: false }, false)).toMatchObject({ kind: "trial", daysLeft: 10 });
    expect(lessonAccess({ now: at(signUp, 9.5), createdAt: signUp, planUntil: null, exempt: false }, false)).toMatchObject({ kind: "trial", daysLeft: 1 });
  });
  it("locks on day 11 without a plan", () => {
    expect(lessonAccess({ now: at(signUp, 10), createdAt: signUp, planUntil: null, exempt: false }, false)).toMatchObject({ kind: "locked" });
  });
  it("is open while a plan runs, and locks again when it ends", () => {
    const until = at(signUp, 40);
    expect(lessonAccess({ now: at(signUp, 20), createdAt: signUp, planUntil: until, exempt: false }, false)).toEqual({ kind: "plan", until });
    expect(lessonAccess({ now: at(signUp, 41), createdAt: signUp, planUntil: until, exempt: false }, false)).toMatchObject({ kind: "locked", planEndedAt: until });
  });
  it("never locks an exempt account (admin, unlimited)", () => {
    expect(lessonAccess({ now: at(signUp, 100), createdAt: signUp, planUntil: null, exempt: true }, false)).toEqual({ kind: "open" });
  });
});

describe("extendPlan / daysLeft", () => {
  const now = at(LAUNCH, 5);
  it("adds 30 days from now, or from the end of a plan still running", () => {
    expect(extendPlan(null, now)).toEqual(at(now, 30));
    expect(extendPlan(at(now, -3), now)).toEqual(at(now, 30));
    expect(extendPlan(at(now, 10), now)).toEqual(at(now, 40));
  });
  it("never says 0 days while time is left", () => {
    expect(daysLeft(at(now, 0.01), now)).toBe(1);
  });
});

describe("the free mock for finishing a part", () => {
  const all = (steps: readonly string[]) => Object.fromEntries(steps.map((s) => [s, 1]));
  it("is earned by every lesson of any one part, and only once", () => {
    expect(earnedMocks({})).toBe(0);
    expect(earnedMocks(all(PART_LESSONS["1.2"].slice(0, -1)))).toBe(0);
    expect(earnedMocks(all(PART_LESSONS["1.2"]))).toBe(1);
    expect(finishedPart(all(PART_LESSONS["3"]))).toBe("3");
    expect(earnedMocks({ ...all(PART_LESSONS["1.2"]), ...all(PART_LESSONS["2"]) })).toBe(1);
  });
  it("names only real lesson steps", () => {
    for (const step of [...Object.values(PART_LESSONS).flat(), "intro"]) expect(getLessonFlow(step), step).toBeTruthy();
    expect(ALWAYS_OPEN_LESSONS.has("intro")).toBe(true);
  });
});
