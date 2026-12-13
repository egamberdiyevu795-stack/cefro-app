import { describe, expect, it } from "vitest";
import { DAILY_GOAL, localDate, parseGoalDay, recordLesson } from "./daily-goal";

const at = (iso: string) => new Date(iso);

describe("daily goal: 3 lessons a day", () => {
  it("counts each lesson once a day and reaches the goal on the third", () => {
    const now = at("2026-12-13T15:00:00");
    let p = recordLesson(null, "intro", now);
    expect(p).toMatchObject({ count: 1, justReached: false });
    p = recordLesson(p.day, "intro", now);
    expect(p).toMatchObject({ count: 1, justReached: false });
    p = recordLesson(p.day, "speaking-intro", now);
    expect(p.count).toBe(2);
    p = recordLesson(p.day, "part-2-lesson-0", now);
    expect(p).toMatchObject({ count: DAILY_GOAL, justReached: true });
    p = recordLesson(p.day, "part-2-lesson-1", now);
    expect(p).toMatchObject({ count: 4, justReached: false });
  });

  it("a new day starts from zero", () => {
    const yesterday = recordLesson(null, "intro", at("2026-12-13T23:50:00")).day;
    expect(recordLesson(yesterday, "speaking-intro", at("2026-12-14T00:10:00"))).toMatchObject({ count: 1, day: { date: "2026-12-14" } });
  });

  it("reads only well-formed storage", () => {
    expect(parseGoalDay(null)).toBeNull();
    expect(parseGoalDay("not json")).toBeNull();
    expect(parseGoalDay(JSON.stringify({ date: 5, steps: [] }))).toBeNull();
    expect(parseGoalDay(JSON.stringify({ date: "2026-12-13", steps: ["a", 3, "b"] }))).toEqual({ date: "2026-12-13", steps: ["a", "b"] });
    expect(localDate(at("2026-01-05T08:00:00"))).toBe("2026-01-05");
  });
});
