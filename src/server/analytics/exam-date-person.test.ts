import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ getDb: vi.fn() }));
vi.mock("@/server/posthog-server", () => ({ getPostHogServer: () => null }));

const { examDateProperties, setExamDatePerson } = await import("./exam-date-person");

describe("examDateProperties", () => {
  it("sends the date when there is one", () => {
    expect(examDateProperties({ examDate: "2027-01-15", examDateSkippedAt: null })).toEqual({ exam_date: "2027-01-15", exam_date_skipped: false });
  });
  it("marks Skip only when there is no date", () => {
    expect(examDateProperties({ examDate: null, examDateSkippedAt: "2026-12-20T10:00:00Z" })).toEqual({ exam_date: null, exam_date_skipped: true });
    expect(examDateProperties({ examDate: "2027-01-15", examDateSkippedAt: "2026-12-20T10:00:00Z" }).exam_date_skipped).toBe(false);
  });
  it("never throws without PostHog", async () => {
    await expect(setExamDatePerson("u1", { examDate: null, examDateSkippedAt: null })).resolves.toBeUndefined();
  });
});
