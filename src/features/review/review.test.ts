import { describe, expect, it } from "vitest";
import { anonStudentId } from "../../server/review/anon";
import { buildExport, caseId, scrubDeep, scrubText } from "./export";
import { isConfirmed, labelFromProperties, labelProperties, latestLabels, parseLabelInput, progressOf } from "./model";
import type { ReviewRecord } from "./types";

const STEPS = new Set(["part-2-lesson-2", "part-3-lesson-1"]);

describe("labels", () => {
  it("a case is confirmed when both questions are answered and the 'no' answers say what is wrong", () => {
    expect(isConfirmed({ bandOk: true, wrongCap: null, note: null, lessonOk: true, lessonStep: null, quickWinOk: null, wrongQuickWins: [] })).toBe(true);
    expect(isConfirmed({ bandOk: true, wrongCap: null, note: null, lessonOk: null, lessonStep: null, quickWinOk: null, wrongQuickWins: [] })).toBe(false);
    expect(isConfirmed({ bandOk: false, wrongCap: null, note: null, lessonOk: true, lessonStep: null, quickWinOk: null, wrongQuickWins: [] })).toBe(false);
    expect(isConfirmed({ bandOk: false, wrongCap: "language", note: null, lessonOk: false, lessonStep: null, quickWinOk: null, wrongQuickWins: [] })).toBe(false);
    expect(isConfirmed({ bandOk: false, wrongCap: "language", note: "x", lessonOk: false, lessonStep: "part-2-lesson-2", quickWinOk: null, wrongQuickWins: [] })).toBe(true);
    expect(isConfirmed(null)).toBe(false);
  });

  it("parses what the browser sends: unknown caps and lessons are refused, an answer of 'ha' drops the extras", () => {
    expect(parseLabelInput({ bandOk: false, wrongCap: "language", lessonOk: false, lessonStep: "part-2-lesson-2", quickWinOk: null, wrongQuickWins: [], note: "  too hard " }, STEPS)).toEqual({ bandOk: false, wrongCap: "language", note: "too hard", lessonOk: false, lessonStep: "part-2-lesson-2", quickWinOk: null, wrongQuickWins: [] });
    expect(parseLabelInput({ bandOk: true, wrongCap: "language", lessonOk: true, lessonStep: "part-2-lesson-2", quickWinOk: null, wrongQuickWins: [] }, STEPS)).toMatchObject({ wrongCap: null, lessonStep: null, quickWinOk: null, wrongQuickWins: [] });
    expect(parseLabelInput({ bandOk: false, wrongCap: "nope" }, STEPS)).toBeNull();
    expect(parseLabelInput({ lessonOk: false, lessonStep: "not-a-lesson", quickWinOk: null, wrongQuickWins: [] }, STEPS)).toBeNull();
    expect(parseLabelInput({ bandOk: "yes" }, STEPS)).toBeNull();
    expect(parseLabelInput(null, STEPS)).toBeNull();
  });

  it("round-trips through the event properties; the latest event of an attempt wins, in any order", () => {
    const first = { bandOk: true, wrongCap: null, note: null, lessonOk: null, lessonStep: null, quickWinOk: null, wrongQuickWins: [] };
    const second = { bandOk: false, wrongCap: "questions" as const, note: "Q2 was answered", lessonOk: true, lessonStep: null, quickWinOk: null, wrongQuickWins: [] };
    expect(labelFromProperties(labelProperties("2", second), "t")).toEqual({ ...second, at: "t" });
    const events = [
      { attemptId: "a", properties: labelProperties("2", second), occurredAt: "2026-12-06T10:00:00Z" },
      { attemptId: "a", properties: labelProperties("2", first), occurredAt: "2026-12-06T09:00:00Z" },
      { attemptId: "b", properties: labelProperties("3", first), occurredAt: "2026-12-06T09:30:00Z" },
      { attemptId: null, properties: labelProperties("3", first), occurredAt: "2026-12-06T09:31:00Z" },
    ];
    const latest = latestLabels(events);
    expect(latest.get("a")).toMatchObject({ bandOk: false, wrongCap: "questions" });
    expect(latest.get("b")).toMatchObject({ bandOk: true });
    expect(latest.size).toBe(2);
    expect(labelFromProperties("junk", "t")).toBeNull();
  });

  it("progress counts confirmed parts of the scored ones: 'n/28 tasdiqlandi'", () => {
    const done = { bandOk: true, wrongCap: null, note: null, lessonOk: true, lessonStep: null, quickWinOk: null, wrongQuickWins: [] };
    expect(progressOf([{ reviewable: true, label: done }, { reviewable: true, label: null }, { reviewable: false, label: null }, { reviewable: true, label: { ...done, lessonOk: null } }])).toEqual({ done: 1, total: 3 });
  });
});

describe("the export keeps students anonymous", () => {
  const record = (over: Partial<ReviewRecord> = {}): ReviewRecord => ({
    attemptId: "11111111-1111-4111-8111-111111111111",
    student: anonStudentId("user-id-1"),
    mockNo: 2,
    part: "1.2",
    attemptNo: 1,
    taskTitle: "Shopping",
    state: "scored",
    transcript: "Call me on +998 90 123 45 67 or mail jasur@example.com. I like shopping.",
    durationMs: 61000,
    band: { band: 3, label: "Lower B1", bandMax: 5, targetBand: 4 },
    analysis: null,
    explanation: null,
    shortcuts: [],
    lesson: null,
    reviewable: false,
    label: { bandOk: true, wrongCap: null, note: "call 998901234567", lessonOk: true, lessonStep: null, quickWinOk: null, wrongQuickWins: [], at: "2026-12-06T10:00:00Z" },
    flags: [{ part: "1.2", kind: "language", band: 3, at: "t" }],
    stored: { result: { assessment: { strengths: [{ quote: "write to ali@mail.uz" }] }, scoring: { band: 3 }, when: "2026-12-06" }, prompts: ["Describe the pictures."] },
    ...over,
  });

  it("the anonymous id is stable, short and not the user id", () => {
    expect(anonStudentId("user-id-1")).toBe(anonStudentId("user-id-1"));
    expect(anonStudentId("user-id-1")).not.toBe(anonStudentId("user-id-2"));
    expect(anonStudentId("user-id-1")).toMatch(/^S-[0-9a-f]{6}$/);
  });

  it("carries the transcript, stored result and label, with no ids, emails or phone numbers", () => {
    const out = buildExport([record()], new Date("2026-12-06T12:00:00Z"));
    const text = JSON.stringify(out);
    expect(out.parts[0].id).toBe(caseId(record()));
    expect(out.parts[0].transcript).toContain("I like shopping.");
    expect(out.parts[0].label).toMatchObject({ bandOk: true, savedAt: "2026-12-06T10:00:00Z" });
    expect(text).not.toContain("user-id-1");
    expect(text).not.toContain("11111111-1111-4111-8111-111111111111");
    expect(text).not.toMatch(/@[a-z]+\.(com|uz)/);
    expect(text).not.toContain("998901234567");
    expect(text).not.toContain("123 45 67");
    expect(text).toContain("2026-12-06"); // dates and numbers in the stored result are untouched
  });

  it("scrubs strings only, keeping numbers and keys", () => {
    expect(scrubText("a@b.co and 12345678")).toBe("[email] and [raqam]");
    expect(scrubDeep({ n: 12345678, s: ["x@y.zz"] })).toEqual({ n: 12345678, s: ["[email]"] });
  });
});
