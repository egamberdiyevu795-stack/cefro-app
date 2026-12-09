import { describe, expect, it } from "vitest";
import { introNext } from "./intro-next";

describe("introNext", () => {
  it("returns a real lesson page", () => {
    expect(introNext("/learn/part-1-2-lesson-1")).toBe("/learn/part-1-2-lesson-1");
    expect(introNext("/learn/part-1-2-lesson-0")).toBe("/learn/part-1-2-lesson-0");
  });
  it("refuses anything else", () => {
    for (const bad of [undefined, "", "/learn/intro", "/learn/no-such-lesson", "https://evil.example/learn/part-2-lesson-0", "//evil.example", "/learn/part-2-lesson-0?x=1", "/dashboard"]) {
      expect(introNext(bad)).toBeUndefined();
    }
  });
});
