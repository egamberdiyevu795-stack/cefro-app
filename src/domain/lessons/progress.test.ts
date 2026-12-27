import { describe, expect, it } from "vitest";
import { clearBridgeRetryResults, clearLessonRetryResults, mergeProgress, parseProgress, parseResume } from "./progress";

const R = (index: number, at: number) => ({ index, completed: ["a"], answers: { q: "b" }, mistakes: {}, roundPeeks: { 2: 1 }, practice: {}, at });

describe("lesson progress", () => {
  it("parses leniently: unknown lessons, damaged entries and odd ids are dropped", () => {
    expect(parseProgress("not json")).toEqual({ done: {}, resume: {} });
    const p = parseProgress(JSON.stringify({ done: { "part-2-lesson-0": 5, nope: 6, "part-2-lesson-1": "x" }, resume: { "part-2-lesson-2": R(3, 9), "part-2-lesson-4": { index: -1, at: 1 } } }));
    expect(p.done).toEqual({ "part-2-lesson-0": 5 });
    expect(Object.keys(p.resume)).toEqual(["part-2-lesson-2"]);
    expect(parseResume({ ...R(1, 2), answers: { "bad key!": "x", ok: "<script>" } })?.answers).toEqual({});
  });

  it("merges two copies: done if either says so, the newer resume wins, a resume older than the finish is dropped", () => {
    const a = { done: { "part-2-lesson-0": 10 }, resume: { "part-2-lesson-1": R(2, 20), "part-2-lesson-2": R(1, 5) } };
    const b = { done: { "part-2-lesson-0": 8, "part-2-lesson-2": 30 }, resume: { "part-2-lesson-1": R(4, 25) } };
    const m = mergeProgress(a, b);
    expect(m.done).toEqual({ "part-2-lesson-0": 8, "part-2-lesson-2": 30 });
    expect(m.resume["part-2-lesson-1"].index).toBe(4);
    expect(m.resume["part-2-lesson-2"]).toBeUndefined();
  });

  it("clears only the 6.5 bridge result when retrying", () => {
    expect(clearBridgeRetryResults({
      "bridge-disagreement-speak": "yes-yes",
      "bridge-forgive-prep": "done",
      "bridge-forgive-attempt": "no-yes",
    })).toEqual({ "bridge-disagreement-speak": "yes-yes" });
  });

  it("clears only the milestone result checked by each retry", () => {
    const state = { answers: { "q3-speak": "passed", "happy-speak": "done", other: "keep" }, roundPeeks: { 2: 4, 3: 1, 5: 2 }, practice: { happy: 118, team: 121 } };
    expect(clearLessonRetryResults("part-2-lesson-2", "l2-7", state)).toEqual({ ...state, roundPeeks: { 2: 4, 5: 2 } });
    expect(clearLessonRetryResults("part-2-lesson-3b", "l3b-4", state)).toEqual({ ...state, roundPeeks: { 2: 4, 5: 2 } });
    expect(clearLessonRetryResults("part-2-lesson-4", "l4-5", state)).toEqual({ ...state, roundPeeks: { 2: 4, 5: 2 } });
    expect(clearLessonRetryResults("part-2-lesson-4", "l4-6", state)).toEqual({ ...state, roundPeeks: { 2: 4, 3: 1 } });
    expect(clearLessonRetryResults("part-2-lesson-5", "l5-3", state)).toEqual({ ...state, answers: { "happy-speak": "done", other: "keep" } });
    expect(clearLessonRetryResults("part-2-lesson-6", "l6-happy-speak", state)).toEqual({
      ...state,
      answers: { "q3-speak": "passed", other: "keep" },
      practice: { team: 121 },
    });
  });
});

describe("score plan", () => {
  const with_ = (points: string, at: number) => ({ done: {}, resume: {}, plan: { points, at } });
  it("is kept through reading and merging; the newer plan wins and a save without one never drops it", () => {
    expect(parseProgress(JSON.stringify(with_("5-4-3-3", 5))).plan).toEqual({ points: "5-4-3-3", at: 5 });
    expect(mergeProgress(with_("5-4-3-3", 5), with_("5-5-3-3", 9)).plan?.points).toBe("5-5-3-3");
    expect(mergeProgress(with_("5-4-3-3", 9), with_("5-5-3-3", 5)).plan?.points).toBe("5-4-3-3");
    expect(mergeProgress(with_("5-4-3-3", 9), { done: {}, resume: {} }).plan?.points).toBe("5-4-3-3");
  });
  it("drops a plan that is not one", () => {
    expect(parseProgress({ done: {}, resume: {}, plan: { points: "9-9-9-9", at: 5 } }).plan).toBeUndefined();
  });
});
