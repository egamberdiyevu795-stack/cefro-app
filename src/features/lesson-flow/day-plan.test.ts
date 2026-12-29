import { describe, expect, it } from "vitest";
import { DAY_PLAN, INTRO_STEP, PLAN_PART_NAMES, PLAN_PART_ORDER } from "@/content/lesson-flow/day-plan";
import { SPEAKING_INTRO_STEP } from "@/content/lesson-flow/speaking-intro";
import { PART_NAMES } from "@/features/dashboard/progress";
import { chosenPart, dayEndView, PART_MAPS, partPlan, partsInOrder, streak, todayView, TOTAL_DAYS, weekStrip } from "./day-plan";

// Sunday 27 Dec 2026, 12:00 in Tashkent (07:00 UTC).
const NOW = Date.UTC(2026, 11, 27, 7, 0);
const H = 3_600_000;
const D = 24 * H;

describe("the day plan's content", () => {
  it("puts every lesson of every map in exactly one day, in map order", () => {
    for (const part of PLAN_PART_ORDER) {
      expect(DAY_PLAN[part].flatMap((d) => d.steps)).toEqual(PART_MAPS[part].map((l) => l.step));
    }
  });
  it("has 13 days", () => expect(TOTAL_DAYS).toBe(13));
  it("keeps its copies of the intro step and the part names in step with the originals", () => {
    expect(INTRO_STEP).toBe(SPEAKING_INTRO_STEP);
    expect(PLAN_PART_NAMES).toEqual(PART_NAMES);
  });
});

describe("partPlan", () => {
  it("makes the first unfinished day today", () => {
    const plan = partPlan("1.1", { done: { "part-1-1-lesson-0": NOW, "part-1-1-lesson-1": NOW, "part-1-1-lesson-2": NOW, "part-1-1-lesson-7": NOW } });
    expect(plan.days.map((d) => d.state)).toEqual(["done", "today", "next", "next"]);
    expect(plan.current?.href).toBe("/learn/part-1-1-lesson-3");
    expect(plan.doneDays).toBe(1);
  });
  it("opens the first unfinished lesson of a half-done day", () => {
    const plan = partPlan("1.1", { done: { "part-1-1-lesson-0": NOW } });
    expect(plan.current?.n).toBe(1);
    expect(plan.current?.href).toBe("/learn/part-1-1-lesson-1");
  });
  it("counts a skipped welcome lesson as done once a later lesson is finished", () => {
    const plan = partPlan("2", { done: { "part-2-lesson-1": NOW, "part-2-lesson-2": NOW } });
    expect(plan.days[0].state).toBe("done");
  });
});

describe("chosenPart and order", () => {
  it("follows the choice, else the part last worked on, else 1.1 (as Home's lesson card)", () => {
    expect(chosenPart("2", { done: {} })).toBe("2");
    expect(chosenPart(undefined, { done: { "part-3-lesson-1": NOW, "part-1-2-lesson-1": NOW - H } })).toBe("3");
    expect(chosenPart("unknown", { done: { "part-3-lesson-1": NOW } })).toBe("1.1");
    expect(chosenPart(undefined, { done: {} })).toBe("1.1");
  });
  it("puts the chosen part first", () => expect(partsInOrder("2")).toEqual(["2", "1.1", "1.2", "3"]));
});

describe("todayView", () => {
  const day1 = { "part-1-1-lesson-0": NOW - D, "part-1-1-lesson-1": NOW - D, "part-1-1-lesson-2": NOW - D, "part-1-1-lesson-7": NOW - D };
  it("shows the next day when yesterday's day is done", () => {
    const view = todayView("1.1", { done: day1 }, NOW);
    expect(view.kind).toBe("today");
    expect(view.day?.n).toBe(2);
    expect(view.dayNumber).toBe(2);
  });
  it("says today is done when the day was finished today and tomorrow's not started", () => {
    const view = todayView("1.1", { done: { ...day1, "part-1-1-lesson-7": NOW - H } }, NOW);
    expect(view.kind).toBe("done-today");
    expect(view.day?.n).toBe(2);
    expect(view.dayNumber).toBe(1);
  });
  it("goes back to today once the next day is started", () => {
    const view = todayView("1.1", { done: { ...day1, "part-1-1-lesson-7": NOW - H }, resumeAt: { "part-1-1-lesson-3": NOW } }, NOW);
    expect(view.kind).toBe("today");
  });
  it("is all-done when every day of the part is done", () => {
    const done = Object.fromEntries(PART_MAPS["1.2"].map((l) => [l.step, NOW - 3 * D]));
    expect(todayView("1.2", { done }, NOW).kind).toBe("all-done");
  });
});

describe("weekStrip and streak", () => {
  it("marks the days with a finished lesson, Monday first", () => {
    const week = weekStrip({ a: NOW, b: NOW - 2 * D }, NOW);
    expect(week.map((d) => d.label)).toEqual(["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"]);
    expect(week[6]).toMatchObject({ today: true, active: true, date: 27 });
    expect(week[4].active).toBe(true);
    expect(week[5].active).toBe(false);
  });
  it("counts days in a row, from yesterday when today has nothing yet", () => {
    expect(streak({ a: NOW, b: NOW - D, c: NOW - 2 * D, d: NOW - 4 * D }, NOW)).toBe(3);
    expect(streak({ b: NOW - D, c: NOW - 2 * D }, NOW)).toBe(2);
    expect(streak({ c: NOW - 2 * D }, NOW)).toBe(0);
  });
});

describe("dayEndView", () => {
  it("names the next lesson of an unfinished day", () => {
    const view = dayEndView("part-1-1-lesson-1", { "part-1-1-lesson-0": NOW }, NOW);
    expect(view?.finished).toBe(false);
    expect(view?.nextHref).toBe("/learn/part-1-1-lesson-2");
  });
  it("finishes the day with its last lesson and names tomorrow", () => {
    const view = dayEndView("part-1-1-lesson-7", { "part-1-1-lesson-0": NOW, "part-1-1-lesson-1": NOW, "part-1-1-lesson-2": NOW }, NOW);
    expect(view?.finished).toBe(true);
    expect(view?.tomorrow?.n).toBe(2);
  });
  it("knows nothing of steps outside the plan", () => expect(dayEndView("speaking-intro", {}, NOW)).toBeNull());
});
