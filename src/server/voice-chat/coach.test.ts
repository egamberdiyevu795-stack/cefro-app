import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import type { ExamPartId } from "@/domain/speaking/exam-part";
import { NOT_DONE_PART } from "@/features/mock-result/part-source";
import { mockQuickWinsOf } from "@/features/mock-result/view-model";
import { demoMockAnswer, demoMockResult } from "@/server/demo/demo-mock";
import { answerFrom, buildCoach, COACH_TRIES } from "./coach";
import { contextText, systemPrompt } from "./prompt";

/** The demo mock with only one part done, so each part's coaching can be read on its own. */
async function coachOf(only: ExamPartId | null) {
  const whole = await demoMockResult();
  const mock = only ? { ...whole, parts: whole.parts.map((p) => (p.part === only ? p : NOT_DONE_PART(p.part))) } : whole;
  const answers = new Map(await Promise.all(mock.parts.map(async (p) => [p.part, await demoMockAnswer(p.part)] as const)));
  const coach = buildCoach({
    mock,
    answerOf: (part) => answerFrom(answers.get(part) ?? null),
    facts: ["Full mock exams finished so far: 2 (this one included)."],
  });
  return { mock, coach: coach! };
}

describe("the coach after a mock", () => {
  it("talks about the same problem as the result page, and knows what went wrong in the other parts", async () => {
    const { mock, coach } = await coachOf(null);
    const report = mockQuickWinsOf(mock.parts).report!;
    expect(coach.screen.partLabel).toBe(`Part ${report.part}`);
    expect(coach.brief).toContain(report.main.problem);
    // After a full mock he can count the points in every part, not only in one.
    for (const o of report.others) expect(coach.brief).toContain(o.problem.replace(/\s+/g, " ").trim());
    expect(coach.screen.lesson).toEqual({ title: report.main.lesson.title, href: report.main.lessonHref });
    expect(coach.screen.tries).toBe(COACH_TRIES);
  });

  it("counts the points to the next level after a full mock, and never for a single part", async () => {
    const { mock, coach } = await coachOf(null);
    const raw = mock.parts.reduce((n, p) => n + p.band!.band, 0);
    expect(coach.brief).toContain(`Together: ${raw} of 21`);
    if (raw < 14) expect(coach.brief).toContain(`B2 from 14 (${14 - raw} more)`);
    expect((await coachOf("2")).coach.brief).not.toContain("Together:");
  });

  it.each(["1.1", "1.2", "2", "3"] as const)("Part %s: shows the question to try again and what they said", async (part) => {
    const { coach } = await coachOf(part);
    if (process.env.SHOW) (await import("node:fs")).appendFileSync("/tmp/briefs.txt", `\n===== ${part}\n${coach.brief}\n${JSON.stringify(coach.screen, null, 1)}`);
    expect(coach.screen.question.length).toBeGreaterThan(10);
    expect(coach.screen.images).toHaveLength(part === "1.2" ? 2 : 0);
    if (part === "3") expect(coach.screen.details).toHaveLength(2);
    expect(coach.brief).not.toContain("**");
    // The scoring stored that question 3 was skipped: that one question is asked again, not all three (29 Dec).
    if (part === "1.1") expect(coach.screen).toMatchObject({ question: expect.stringContaining("spend the most time"), details: [] });
  });

  it("shows only the question the quoted words answer, when the scoring stored it", async () => {
    const whole = await demoMockResult();
    const mock = { ...whole, parts: whole.parts.map((p) => (p.part === "1.1" ? p : NOT_DONE_PART(p.part))) };
    const answer = { ...answerFrom(await demoMockAnswer("1.1"))!, evidence: ["I usually sleep late at the weekend", "My favourite food is plov", "School is big and I have many classes there."] };
    expect(buildCoach({ mock, answerOf: () => answer, facts: [] })!.screen).toMatchObject({ question: expect.stringContaining("spend the most time"), details: [] });
  });

  it("nothing scored: no coach", async () => {
    const whole = await demoMockResult();
    expect(buildCoach({ mock: { ...whole, parts: whole.parts.map((p) => NOT_DONE_PART(p.part)) }, answerOf: () => null, facts: [] })).toBeNull();
  });

  it("opens by himself, counts the tries down, and ends without another question", async () => {
    const { coach } = await coachOf("2");
    const at = (step: "opening" | "try" | "last") => contextText({ question: null, turns: [{ heard: "", said: "Salom" }], coach: { brief: coach.brief, step, left: 3 } });
    expect(at("opening")).toContain("you speak first");
    expect(at("opening")).not.toContain("new recording");
    expect(at("try")).toContain("Answers left in this talk after this one: 3");
    expect(at("last")).toContain("without a new question");
    expect(at("try")).not.toContain("Learner: \n");
    expect(systemPrompt({ question: null, turns: [] })).not.toContain("OWN TEACHER");
    expect(contextText({ question: null, turns: [], facts: ["Their real exam is in 9 days."] })).toContain("9 days");
  });
});

describe("he does not drill", () => {
  const said = (text: string) => contextText({ question: null, turns: [{ heard: "Salom", said: text }] });
  it("one invitation to say a sentence aloud, then never again in that talk", () => {
    for (const text of ["Qani, bir aytib ko‘ring-chi?", "Shu gapni takrorlang.", "Ayting-chi, qanday boshlaysiz?"]) expect(said(text)).toContain("already asked them once");
    expect(said("Futbolni ko‘rdim, zo‘r o‘yin bo‘ldi!")).not.toContain("already asked them once");
  });
});
