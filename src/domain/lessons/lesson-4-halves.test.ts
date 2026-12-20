import { describe, expect, it } from "vitest";
import { LESSON_4, LESSON_4A, LESSON_4B } from "./lesson-4-halves";
import { capOwn, mergeOwn, parseOwn } from "./own-words";
import { mergeProgress, parseProgress } from "./progress";

const place = (index: number, at: number) => ({ index, completed: [], answers: { "p11-4-h1": "x" }, mistakes: {}, roundPeeks: {}, practice: {}, at });

describe("progress from before lesson 4 became two", () => {
  it("finished → both halves finished", () => {
    const p = parseProgress({ done: { [LESSON_4]: 500 }, resume: { [LESSON_4]: place(5, 900) } });
    expect(p).toEqual({ done: { [LESSON_4A]: 500, [LESSON_4B]: 500 }, resume: {} });
  });
  it("stopped in the first half → that half, the same question", () => {
    const p = parseProgress({ done: {}, resume: { [LESSON_4]: place(8, 900) } }); // question 3 with the text visible
    expect(p.done).toEqual({});
    expect(p.resume).toEqual({ [LESSON_4A]: place(7, 900) });
  });
  it("stopped at or after the first stop point → half 1 finished, half 2 goes on", () => {
    expect(parseProgress({ done: {}, resume: { [LESSON_4]: place(17, 900) } })).toEqual({ done: { [LESSON_4A]: 900 }, resume: { [LESSON_4B]: place(0, 900) } });
    expect(parseProgress({ done: {}, resume: { [LESSON_4]: place(33, 900) } }).resume[LESSON_4B].index).toBe(10);
  });
  it("new progress is left alone, and a newer place in a half wins over the old one", () => {
    const now = { done: { [LESSON_4A]: 5 }, resume: { [LESSON_4B]: place(3, 900) } };
    expect(parseProgress(now)).toEqual(now);
    expect(parseProgress({ done: {}, resume: { [LESSON_4]: place(20, 100), [LESSON_4B]: place(3, 900) } }).resume[LESSON_4B].index).toBe(3);
  });
});

describe("the student's own words", () => {
  const a = (city: string, at: number) => ({ p: "012", s: { tashkent: city }, at });
  it("keeps valid answers and drops the rest", () => {
    expect(parseOwn({ answers: { 1: a("Chirchiq {x}*", 5), 11: a("no", 5), 2: { p: "039", s: {}, at: 5 }, 3: null } })).toEqual({ answers: { 1: a("Chirchiq x", 5) } });
    expect(parseOwn({ answers: { 1: { p: "000", s: { k: "y".repeat(500) }, at: 1 } } })?.answers?.["1"].s.k).toHaveLength(120);
    expect(parseOwn({})).toBeUndefined();
    expect(parseOwn("x")).toBeUndefined();
  });
  it("merges by question, the newer copy wins, through the whole progress", () => {
    const x = { done: {}, resume: {}, own: { answers: { "1": a("old", 1), "2": a("two", 1) }, facts: { v: { city1: "new" }, at: 9 } } };
    const y = { done: {}, resume: {}, own: { answers: { "1": a("new", 2) }, facts: { v: { city1: "old" }, at: 3 } } };
    const want = { answers: { "1": a("new", 2), "2": a("two", 1) }, facts: { v: { city1: "new" }, at: 9 } };
    expect(mergeProgress(x, y).own).toEqual(want);
    expect(mergeProgress(y, x).own).toEqual(want);
    expect(mergeOwn(undefined, undefined)).toBeUndefined();
    expect(capOwn({ answers: { "1": a("x", 99) } }, 10).answers?.["1"].at).toBe(10);
  });
});
