import { describe, expect, it } from "vitest";
import { MANY_PEEKS, START_TOPIC, manyPeeks, parseExtraDetails, parseStartDetails, pieceText, sentencesPassed, startKeyPhraseCount, startKeyWords, startRoundTokens, startSentences } from "./start-details";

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
  const flat = (round: 1 | 2 | 3, attempt = 0) => startRoundTokens(START_TOPIC, D, round, attempt).flat();
  const clean = (w: string) => w.replace(/[.,]/g, "");

  it("the score line and the five details are the START's key phrases; the topic is a plain word", () => {
    const words = startKeyWords(START_TOPIC, D).flat();
    expect(startKeyPhraseCount(START_TOPIC, D)).toBe(6);
    const keyWords = words.filter((w) => w.phrase !== undefined).map((w) => clean(w.word));
    expect(keyWords).toEqual(["I", "have", "had", "many", "CEFR", "2024,", "18", "home", "my", "family"].map(clean));
    expect(words.find((w) => clean(w.word) === "happy")?.phrase).toBeUndefined();
  });

  it("round 1 shows everything; round 2 hides 1–2 words per key phrase and nothing else; round 3 shows the first letters of every word, the details too", () => {
    expect(flat(1).every((t) => !t.hidden)).toBe(true);
    const r2 = flat(2);
    expect(r2.filter((t) => t.hidden).every((t) => t.key)).toBe(true);
    // Single-word details are the one candidate of their phrase: hidden every try. "my family": only "family" (never "my").
    for (const word of ["CEFR", "2024", "18", "home", "family"]) expect(r2.find((t) => clean(t.word) === word)?.hidden, word).toBe(true);
    expect(r2.find((t) => t.word === "my")?.hidden).toBe(false);
    // Everything outside key phrases is visible, so is the topic, and most of "I have had many".
    for (const word of ["happy", "days", "special", "result", "saw"]) expect(r2.find((t) => clean(t.word) === word)?.hidden, word).toBe(false);
    expect(r2.filter((t) => ["have", "had", "many"].includes(t.word) && t.hidden)).toHaveLength(1);
    const r3 = flat(3);
    // Round 3: first letters of every word. Words of 1–3 letters stay in full ("I", "had", "my").
    for (const t of r3) {
      const c = clean(t.word);
      if (c.length <= 3 || /^\d+$/.test(c)) expect(t.hidden, t.word).toBe(false);
      else expect(t.hidden, t.word).toBe(true);
    }
    // The student's own details too (no exception): CEFR → "C", home → "h", family → "f"; "2024" and "18" are numbers (in full).
    const shown = (w: string) => clean(r3.find((t) => clean(t.word) === w)?.shown ?? "");
    expect(shown("CEFR")).toBe("C");
    expect(shown("home")).toBe("h");
    expect(shown("family")).toBe("f");
    expect(shown("happy")).toBe("h");
    expect(shown("2024")).toBe("2024");
    expect(shown("18")).toBe("18");
    // Never a whole word hidden: every 4+ letter word keeps its first letter, a digraph keeps two.
    expect(r3.every((t) => !/^_+/.test(t.shown))).toBe(true);
  });

  it("a retry hides a different word of 'I have had many'; across retries each of its words is hidden", () => {
    const hiddenOfScoreLine = (attempt: number) => flat(2, attempt).filter((t) => t.key && ["I", "have", "had", "many"].includes(t.word) && t.hidden).map((t) => t.word);
    expect(hiddenOfScoreLine(0)).not.toEqual(hiddenOfScoreLine(1));
    expect(hiddenOfScoreLine(1)).not.toEqual(hiddenOfScoreLine(2));
    expect(new Set([0, 1, 2].flatMap(hiddenOfScoreLine))).toEqual(new Set(["have", "had", "many"]));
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
