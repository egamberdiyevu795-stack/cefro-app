import { describe, expect, it } from "vitest";
import type { Item } from "@/content/lesson-flow";
import { nextPause } from "./LessonPlayer";

const m = (text: string): Item => ({ kind: "msg", text });
const card: Item = { kind: "card", lines: [] };
const choice = { kind: "choice", id: "c", options: [] } as unknown as Item;

describe("the lesson chat waits for a tap after two things to read", () => {
  it("pauses after two, then after two more", () => {
    const items = [m("1"), m("2"), card, m("3"), m("4"), m("5")];
    expect(nextPause(items, 0)).toBe(2);
    expect(nextPause(items, 2)).toBe(4);
    expect(nextPause(items, 4)).toBeNull();
  });
  it("does not ask for a tap for one last message, and never holds back a task", () => {
    expect(nextPause([m("1"), m("2"), m("3")], 0)).toBeNull();
    expect(nextPause([m("1"), m("2"), m("3"), choice], 0)).toBeNull();
    expect(nextPause([m("1"), m("2"), choice, m("3")], 0)).toBeNull();
  });
});

describe("the Part 3 skeleton", () => {
  it("is a full screen of reading: what follows it waits for a tap", () => {
    const skeleton = { kind: "p3-skeleton", parts: ["KIRISH"], fill: "gaps" } as Item;
    expect(nextPause([m("1"), skeleton, m("2"), m("3")], 0)).toBe(2);
    expect(nextPause([m("1"), skeleton, m("2")], 0)).toBeNull();
  });
});
