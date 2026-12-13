import { describe, expect, it } from "vitest";
import { snoozeDays } from "./ExamDatePrompt";
import { EXAM_CHOICE_ID, EXAM_DATE_ID, EXAM_DATE_UNKNOWN, SPEAKING_INTRO, START_CHOICE_ID, examWhenFromDays } from "@/content/lesson-flow/speaking-intro";
import type { LessonContext } from "@/content/lesson-flow/types";

describe("speaking exam date (owner, 13 Dec)", () => {
  it("a picked date answers the range question too", () => {
    expect(examWhenFromDays(0)).toBe("lt2w");
    expect(examWhenFromDays(13)).toBe("lt2w");
    expect(examWhenFromDays(14)).toBe("lt1m");
    expect(examWhenFromDays(31)).toBe("lt1m");
    expect(examWhenFromDays(32)).toBe("1to3m");
    expect(examWhenFromDays(92)).toBe("1to3m");
    expect(examWhenFromDays(93)).toBe("gt3m");
  });

  it("'Hali bilmayman' hides the Home sheet for a day when the exam is close, otherwise for 3 days", () => {
    expect(snoozeDays("lt2w")).toBe(1);
    expect(snoozeDays("lt1m")).toBe(1);
    expect(snoozeDays("1to3m")).toBe(3);
    expect(snoozeDays("gt3m")).toBe(3);
    expect(snoozeDays("unknown")).toBe(3);
    expect(snoozeDays(undefined)).toBe(3);
  });
});

describe("intro, last screen: the date first, the range only after 'Aniq sanani bilmayman'", () => {
  const screen = SPEAKING_INTRO.screens.find((s) => s.id === "si-9")!;
  const ctx = (answers: Record<string, string>) => ({ answers, intro: {}, details: {}, extras: {}, roundPeeks: {}, mistakes: {} }) as unknown as LessonContext;
  const kinds = (answers: Record<string, string>) => screen.items(ctx(answers)).map((i) => (i.kind === "choice" ? `choice:${i.id}` : i.kind));

  it("shows the date picker and no range question at first", () => {
    expect(kinds({})).toContain("exam-date");
    expect(kinds({})).not.toContain(`choice:${EXAM_CHOICE_ID}`);
    expect(kinds({ [EXAM_DATE_ID]: EXAM_DATE_UNKNOWN })).toContain(`choice:${EXAM_CHOICE_ID}`);
  });

  it("goes on with a date (or a range) and a part, never with the part alone", () => {
    expect(screen.ready!(ctx({ [START_CHOICE_ID]: "2" }))).toBe(false);
    expect(screen.ready!(ctx({ [EXAM_DATE_ID]: "2027-01-10", [EXAM_CHOICE_ID]: "lt1m", [START_CHOICE_ID]: "2" }))).toBe(true);
    expect(screen.ready!(ctx({ [EXAM_DATE_ID]: EXAM_DATE_UNKNOWN, [START_CHOICE_ID]: "2" }))).toBe(false);
    expect(screen.ready!(ctx({ [EXAM_DATE_ID]: EXAM_DATE_UNKNOWN, [EXAM_CHOICE_ID]: "unknown", [START_CHOICE_ID]: "2" }))).toBe(true);
  });
});
