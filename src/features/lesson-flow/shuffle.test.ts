import { describe, expect, it } from "vitest";
import { shuffleFor } from "./shuffle";

describe("shuffleFor (Rule 2)", () => {
  const items = ["a", "b", "c"];
  it("keeps every option, never changes the input, and is stable for one student", () => {
    const once = shuffleFor("seed-1", "q1", items);
    expect([...once].sort()).toEqual(items);
    expect(items).toEqual(["a", "b", "c"]);
    expect(shuffleFor("seed-1", "q1", items)).toEqual(once);
  });
  it("puts the right option in every position across students (not usually last)", () => {
    const lastCounts = { a: 0, b: 0, c: 0 } as Record<string, number>;
    for (let s = 0; s < 300; s++) lastCounts[shuffleFor(`student-${s}`, "q1", items).at(-1)!]++;
    for (const key of items) expect(lastCounts[key]).toBeGreaterThan(60);
  });
  it("orders different items differently for the same student", () => {
    const orders = new Set(Array.from({ length: 20 }, (_, i) => shuffleFor("seed-1", `q${i}`, items).join("")));
    expect(orders.size).toBeGreaterThan(2);
  });
});
