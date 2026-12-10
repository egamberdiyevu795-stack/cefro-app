import { describe, expect, it } from "vitest";
import { firstSteps, share, type FirstStepsAccount } from "./first-steps";

const account = (createdAt: string, steps: Partial<FirstStepsAccount> = {}): FirstStepsAccount => ({
  createdAt, telegram: false, openedLesson: false, finishedLesson: false, startedMock: false, sentAnswer: false, ...steps,
});

describe("first steps", () => {
  it("splits at the release and counts any first step once", () => {
    const { before, after } = firstSteps([
      account("2026-12-01T10:00:00.000Z", { openedLesson: true, finishedLesson: true }),
      account("2026-12-02T10:00:00.000Z"),
      account("2026-12-09T17:00:00.000Z", { telegram: true, startedMock: true, sentAnswer: true }),
      account("2026-12-10T08:00:00.000Z", { openedLesson: true }),
    ]);
    expect(before).toEqual({ signedUp: 2, telegram: 0, openedLesson: 1, finishedLesson: 1, startedMock: 0, sentAnswer: 0, anyStep: 1 });
    expect(after).toEqual({ signedUp: 2, telegram: 1, openedLesson: 1, finishedLesson: 0, startedMock: 1, sentAnswer: 1, anyStep: 2 });
  });

  it("writes a share", () => {
    expect(share(3, 7)).toBe("3 of 7 (43%)");
    expect(share(0, 0)).toBe("0");
  });
});
