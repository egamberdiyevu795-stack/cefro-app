import { describe, expect, it } from "vitest";
import { MANY_PEEKS, START_TOPIC, manyPeeks, parseExtraDetails, parseStartDetails, pieceText, sentencesPassed, startRoundTokens, startSentences } from "./start-details";

const D = { exam: "CEFR", year: "2024", age: "18", place: "home", people: "my family" };

describe("the START", () => {
  it("keeps the bridge lesson's new medicine detail with the other Part 2 extras", () => {
    expect(parseExtraDetails({ medicine: "medicine", friend1: "Aziz" })).toEqual({ ok: true, extras: { medicine: "medicine", friend1: "Aziz" } });
  });
  it("is the doc's four sentences, filled from the topic and the student's details", () => {
    const text = startSentences(START_TOPIC, D).map(pieceText).join(" ");
    expect(text).toBe(
      "I have had many happy days, but this one is special for me. It was the day when I got my CEFR exam result. This happened in 2024, when I was 18 years old. I was at home with my family when I saw the result.",
    );
  });

  it("with gaps keeps the structure and leaves topic and details empty; one score line", () => {
    const sentences = startSentences(START_TOPIC, D, true);
    expect(sentences.map(pieceText).join(" ")).toBe(
      "I have had many …, but this one is special for me. It was the day when I got my … exam result. This happened in …, when I was … years old. I was at … with … when I saw the result.",
    );
    expect(sentences.flat().filter((p) => p.kind === "score").map((p) => p.text)).toEqual(["I have had many"]);
    expect(sentences.flat().filter((p) => p.kind === "detail")).toHaveLength(5);
  });
});

describe("rounds", () => {
  const sentences = startSentences(START_TOPIC, D).map(pieceText);
  it("round 1 shows everything, round 2 first letters, round 3 every word hidden; the details always show in full", () => {
    expect(startRoundTokens(sentences, 1, START_TOPIC, D).flat().every((t) => !t.hidden)).toBe(true);
    for (const round of [2, 3] as const) {
      const r = startRoundTokens(sentences, round, START_TOPIC, D).flat();
      for (const word of ["CEFR", "2024", "18", "home", "family", "happy", "days,"]) expect(r.find((t) => t.word.replace(/[.,]/g, "") === word.replace(/,/, ""))?.hidden, `${round} ${word}`).toBe(false);
    }
    const r2 = startRoundTokens(sentences, 2, START_TOPIC, D).flat();
    expect(r2.find((t) => t.word === "special")?.shown).toBe("s");
    const r3 = startRoundTokens(sentences, 3, START_TOPIC, D).flat();
    expect(r3.find((t) => t.word === "special")?.shown).toBe("_______");
    expect(r3.find((t) => t.word === "I")?.hidden).toBe(true);
    expect(r3.filter((t) => t.hidden).length).toBeGreaterThan(r2.filter((t) => t.hidden).length);
  });

  it("a sentence passes at ~80% of its words heard, and stays passed", () => {
    const first = sentencesPassed(sentences, [false, false, false, false], "I have had many happy days but this one is special for me it was the day when I got my CEFR exam result");
    expect(first).toEqual([true, true, false, false]);
    expect(sentencesPassed(sentences, first, "nothing")).toEqual([true, true, false, false]);
  });

  it("many peeks start at the threshold", () => {
    expect(manyPeeks(MANY_PEEKS - 1)).toBe(false);
    expect(manyPeeks(MANY_PEEKS)).toBe(true);
  });
});

describe("parseStartDetails", () => {
  it("accepts the five details", () => {
    expect(parseStartDetails({ exam: "IELTS", year: "2023", age: "17", place: "my room", people: "my friends" })).toEqual({ ok: true, details: { exam: "IELTS", year: "2023", age: "17", place: "my room", people: "my friends" } });
  });
  it("refuses a missing or odd value", () => {
    for (const bad of [null, {}, { ...D, exam: "TOEFL" }, { ...D, year: "24" }, { ...D, age: "3" }, { ...D, place: "" }, { ...D, people: "<script>" }, { ...D, place: "x".repeat(60) }]) {
      expect(parseStartDetails(bad).ok, JSON.stringify(bad)).toBe(false);
    }
  });
});
