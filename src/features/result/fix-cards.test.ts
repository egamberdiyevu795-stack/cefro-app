import { describe, expect, it } from "vitest";
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import { LIVE_36_FLASH_FIXTURES } from "../../../test/fixtures/live-3.6-flash";
import { RAN_OUT_MS, SHORT_MS, detectFixCard, detectFixCards } from "./fix-cards";
import { usedLessonPhrases } from "./lesson-phrases";

/** A real saved Part 2 result with the three questions answered, changed per test. */
function result(statuses: [string, string, string], evidence: [string, string, string] = ["", "", ""]): MultilevelResult {
  const base = structuredClone(LIVE_36_FLASH_FIXTURES["A2-b1-all-three"].runs[0].evaluation.result) as MultilevelResult;
  base.assessment.questions.forEach((q, i) => {
    (q as { status: string }).status = statuses[i];
    q.evidence = evidence[i];
  });
  // These tests are about the four first detectors: a language that is not capped at B1 keeps language_b1 (approved 6 Dec) quiet.
  (base.scoring as { language_level: string }).language_level = "B2";
  return base;
}
const TRANSCRIPT = "I have had many happy days. It was a good day. We went to the park. In the end I was tired.";
const OK: [string, string, string] = ["on_topic", "on_topic", "on_topic"];

describe("fix cards (Part 2)", () => {
  it("fires nothing when all three questions are answered and the answer is long enough", () => {
    expect(detectFixCard(result(OK), TRANSCRIPT, 120_000)).toBeNull();
  });

  it("Q3 not reached: Q3 missing and speech about 2:00 → the emergency exit at 1:30, quoting the last thing said", () => {
    const card = detectFixCard(result(["on_topic", "on_topic", "missing"]), TRANSCRIPT, RAN_OUT_MS)!;
    expect(card.id).toBe("q3_time");
    expect(card.saw.quote).toBe("In the end I was tired.");
    expect(card.words).toContain("In the end, I got my result");
    expect(card.cost).toMatch(/maksimal baho 4 emas, 3/);
    expect(card.lesson.step).toBe("part-2-lesson-7");
  });

  it("Q3 answered with the student's own story: Q3 missing, story words in what they said for it → the people rule", () => {
    const card = detectFixCard(result(["on_topic", "on_topic", "off_topic"], ["", "", "For me that day money was not important, I played football."]), TRANSCRIPT, 100_000, "general")!;
    expect(card.id).toBe("q3_story");
    expect(card.saw.quote).toMatch(/^For me that day/);
    expect(card.words).toContain("I think people");
    expect(card.lesson.step).toBe("part-2-lesson-1");
  });

  it("Q3 own story fires only when the card's Q3 is tagged general (decided 6 Dec): never on a personal or an untagged Q3", () => {
    const own = result(["on_topic", "on_topic", "off_topic"], ["", "", "For me that day money was not important, I played football."]);
    expect(detectFixCard(own, TRANSCRIPT, 100_000, "personal")).toBeNull();
    expect(detectFixCard(own, TRANSCRIPT, 100_000, null)).toBeNull();
    expect(detectFixCard(own, TRANSCRIPT, 100_000)).toBeNull();
  });

  it("Q1 details missing: Q1 missing → the START structure, quoting how the answer began", () => {
    const card = detectFixCard(result(["missing", "on_topic", "on_topic"]), TRANSCRIPT, 100_000)!;
    expect(card.id).toBe("q1_details");
    expect(card.saw.quote).toBe("I have had many happy days.");
    expect(card.lesson.step).toBe("part-2-lesson-2");
  });

  it("answer too short: under about 1:30 → the MIDDLE, showing the time", () => {
    const card = detectFixCard(result(OK), TRANSCRIPT, SHORT_MS - 20_000)!;
    expect(card.id).toBe("too_short");
    expect(card.saw.quote).toBe("1:10 / 2:00");
    expect(card.lesson.step).toBe("part-2-lesson-3a");
  });

  it("the first problem wins, in the order of the table", () => {
    // Q3 missing at ~2:00 and Q1 missing too: the time-out card.
    expect(detectFixCard(result(["missing", "on_topic", "missing"]), TRANSCRIPT, 120_000)!.id).toBe("q3_time");
    // Q1 missing and short: Q1 comes before “too short”.
    expect(detectFixCard(result(["missing", "on_topic", "on_topic"]), TRANSCRIPT, 60_000)!.id).toBe("q1_details");
  });

  it("a result that belongs to no exam part, and a Part 3 result, get no card here", () => {
    const odd = result(OK);
    (odd as { rubric_id: string }).rubric_id = "something-else";
    (odd as { part: number }).part = 9;
    expect(detectFixCard(odd, TRANSCRIPT, 30_000)).toBeNull();
    const part3 = result(OK);
    (part3 as { part: number }).part = 3;
    (part3 as { rubric_id: string }).rubric_id = "multilevel-q8";
    expect(detectFixCards(part3, TRANSCRIPT, 30_000)).toEqual([]);
  });
});

describe("lesson lines used in a transcript", () => {
  it("finds the score lines a student used and quotes their own words", () => {
    const said =
      "I have had many happy days, but this one is special for me. It was the day when I got my CEFR exam result. " +
      "Back in 9th grade my teacher advised me to learn a foreign language. Although it was not easy, I studied hard. " +
      "I could not believe my eyes. Thanks to this result I was accepted.";
    const used = usedLessonPhrases(said).map((p) => p.id);
    expect(used).toEqual(["perfect", "relative", "advised", "although", "believe", "thanks"]);
    expect(usedLessonPhrases(said)[2].quote).toBe("advised me to learn a foreign language");
  });

  it("finds none in an answer that does not use them", () => {
    expect(usedLessonPhrases("My birthday was nice. We ate cake.")).toEqual([]);
  });
});
