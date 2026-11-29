import { describe, expect, it } from "vitest";
import type { HistoryAttempt, HistoryMock } from "@/domain/speaking/history";
import { introTest } from "./intro-data";

let n = 0;
function attempt(part: "1.1" | "1.2" | "2" | "3", band: number, target: number, level: string, o: Partial<HistoryAttempt> = {}): HistoryAttempt {
  n += 1;
  return {
    id: `a${n}`,
    taskId: "t",
    title: "t",
    part,
    createdAt: `2026-11-0${n % 9 + 1}T10:00:00Z`,
    status: "completed",
    isStalled: false,
    failureCode: null,
    recordingDurationMs: 1000,
    previousAttemptId: null,
    sessionId: null,
    result: { scoring: { band, target_band: target, band_max: 5, label: `Band ${band}`, language_level: level, zero_reason: null } } as never,
    ...o,
  };
}
const mock = (id: string, status: HistoryMock["status"] = "finished", createdAt = "2026-11-05T10:00:00Z"): HistoryMock => ({ id, status, createdAt });

describe("introTest", () => {
  it("no attempts: no test yet", () => {
    expect(introTest([], [], "B2")).toEqual({ kind: "none" });
  });

  it("unscored attempts are not a test", () => {
    expect(introTest([attempt("2", 0, 3, "below_B1", { status: "failed", result: null })], [], "B2")).toEqual({ kind: "none" });
  });

  it("only Part 2 answers: the Part 2 entry test, newest answer, with the target", () => {
    const older = attempt("2", 1, 3, "below_B1", { createdAt: "2026-11-01T10:00:00Z" });
    const newer = attempt("2", 2, 3, "B1", { createdAt: "2026-11-02T10:00:00Z" });
    expect(introTest([older, newer], [], "B2")).toEqual({ kind: "part2", level: "B1", target: "B2" });
  });

  it("a finished full mock with all four parts scored: every level and the real weakest part", () => {
    const parts = [
      attempt("1.1", 4, 4, "A2", { sessionId: "m1" }),
      attempt("1.2", 3, 3, "B1", { sessionId: "m1" }),
      attempt("2", 1, 3, "B1", { sessionId: "m1" }), // gap 2
      attempt("3", 3, 5, "B1", { sessionId: "m1" }), // gap 2, higher band → not the weakest
    ];
    expect(introTest(parts, [mock("m1")], "B2")).toEqual({
      kind: "full",
      weakest: "2",
      results: [
        { part: "1.1", level: "A2" },
        { part: "1.2", level: "B1" },
        { part: "2", level: "B1" },
        { part: "3", level: "B1" },
      ],
    });
  });

  it("a mock that is unfinished, or missing a scored part, is not the full test", () => {
    const all = (id: string) => (["1.1", "1.2", "2", "3"] as const).map((p) => attempt(p, 2, 3, "B1", { sessionId: id }));
    expect(introTest(all("m1"), [mock("m1", "in_progress")], "B2").kind).toBe("part2");
    expect(introTest(all("m1").slice(0, 3), [mock("m1")], "B2").kind).toBe("part2");
    expect(introTest(all("m1").slice(0, 3).filter((a) => a.part !== "2"), [mock("m1")], "B2").kind).toBe("none");
  });
});
