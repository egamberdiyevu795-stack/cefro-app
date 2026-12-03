import { afterEach, describe, expect, it, vi } from "vitest";
import { markDone, readStore } from "./progress";

describe("finished lesson milestone results", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps only the local result data needed to show a truthful finish when reopened", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      },
      dispatchEvent: vi.fn(),
    });

    markDone("demo", "part-2-lesson-2", {
      answers: { kept: "answer" },
      roundPeeks: { 3: 1 },
      practice: {},
    });

    expect(readStore("demo").finishedResults?.["part-2-lesson-2"]).toEqual({
      answers: { kept: "answer" },
      roundPeeks: { 3: 1 },
      practice: {},
    });
  });

  it("keeps the bridge finish result in its existing field", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      },
      dispatchEvent: vi.fn(),
    });

    markDone("demo", "part-2-lesson-bridge", { answers: { "bridge-forgive-attempt": "yes-yes" }, roundPeeks: {}, practice: {} });

    expect(readStore("demo").finishedAnswers?.["part-2-lesson-bridge"]).toEqual({ "bridge-forgive-attempt": "yes-yes" });
  });
});
