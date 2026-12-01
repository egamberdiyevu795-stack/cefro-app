import { describe, expect, it } from "vitest";
import { chunkText } from "./answer";
import { Q3_AIM_SECONDS, checkQ3, chunkRoundTokens, chunkSentences, flipPairs, middleSentences, personalWords, reviewChunkOf, answerDetails } from "./chunk-rounds";
import { buildAnswer } from "./answer";
import { FLIP_CARD, MODEL_CARD } from "./chunk-rounds";
import { heardPhrase } from "./speech-match";

const D = { exam: "IELTS", year: "2022", age: "17", place: "school", people: "my parents" };
const X = { grade: "9th", hours: "2", university: "Westminster" };

describe("the MIDDLE and the END match the plan word for word", () => {
  it("MIDDLE part 1 and 2", () => {
    expect(chunkText(chunkSentences("middle1", D, X))).toBe(
      "Back in 9th grade, my teacher advised me to learn a foreign language. At that time, I did not realise how important this advice was. If my teacher had not given me this advice, I would never have started learning English. Although it was not easy, I studied for 2 hours every day.",
    );
    expect(chunkText(chunkSentences("middle2", D, X))).toBe(
      "I put a lot of effort into my studies, but sometimes I wanted to give up, especially when I got a low score in my first mock exam. However, instead of giving up, I focused on my weak points. Step by step, I made significant progress, and I felt ready.",
    );
    expect(middleSentences(D, X)).toHaveLength(7);
  });

  it("END: the happy set, and the bad set of the flip drill", () => {
    expect(chunkText(chunkSentences("end", D, X))).toBe(
      "When I saw my result, I could not believe my eyes, because it was the score I had dreamed of. I was so happy that I could not sleep that night. Thanks to this result, I was accepted to Westminster. That is why this was the happiest day of my life.",
    );
    expect(chunkText(chunkSentences("end", D, X, FLIP_CARD, "bad"))).toBe(
      "When I saw my result, I could not believe my eyes, because it was much lower than I had expected. I was so upset that I could not sleep that night. Because of this result, I was not accepted to Westminster. That is why this was the worst day of my life.",
    );
  });

  it("the flip drill changes exactly five words or phrases", () => {
    expect(flipPairs()).toEqual([
      { happy: "the score I had dreamed of", bad: "much lower than I had expected" },
      { happy: "happy", bad: "upset" },
      { happy: "Thanks to", bad: "Because of" },
      { happy: "was", bad: "was not" },
      { happy: "happiest day", bad: "worst day" },
    ]);
  });

  it("score lines have a reason and no chunk has more than five", () => {
    for (const chunk of ["middle1", "middle2", "end"] as const) {
      const lines = chunkSentences(chunk, D, X).flatMap((s) => s.segments.filter((g) => g.kind === "score"));
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.length).toBeLessThanOrEqual(5);
    }
  });

  it("the END answers Q2; the MIDDLE has no question badge", () => {
    expect(chunkSentences("end", D, X).every((s) => s.q === 2)).toBe(true);
    expect(chunkSentences("middle1", D, X).every((s) => s.q === undefined)).toBe(true);
  });

  it("maps the student's details to the answer's keys", () => {
    expect(answerDetails(D, X)).toEqual({ exam: "IELTS", year: "2022", age: "17", school: "school", people: "my parents", grade: "9th", hours: "2", university: "Westminster" });
    expect(buildAnswer(MODEL_CARD, "happy", {}).middle1).toHaveLength(4);
  });
});

describe("rounds of a chunk", () => {
  const texts = chunkSentences("middle1", D, X).map((s) => s.text);
  const own = (personal: Set<string>) => (t: { word: string }) => personal.has(t.word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").toLowerCase());
  it("each round is harder: 1 everything, 2 first letters, 3 every word hidden; the student's own words always show", () => {
    const personal = personalWords(chunkSentences("middle1", D, X));
    expect(personal.has("9th") && personal.has("2")).toBe(true);
    expect(chunkRoundTokens(texts, 1).flat().every((t) => !t.hidden)).toBe(true);
    const r2 = chunkRoundTokens(texts, 2, personal).flat();
    // Round 2: first letters (short words in full), never more than the word.
    expect(r2.every((t) => t.shown.length <= t.word.length && (t.hidden || t.shown === t.word))).toBe(true);
    expect(r2.find((t) => t.word === "teacher")?.shown).toBe("t");
    expect(r2.filter(own(personal)).every((t) => !t.hidden)).toBe(true);
    const r3 = chunkRoundTokens(texts, 3, personal).flat();
    // Round 3: every other word fully hidden (no letter shows, the real width kept by the screen).
    expect(r3.filter((t) => !own(personal)(t)).every((t) => t.hidden && /^_+[^\p{L}\p{N}]*$/u.test(t.shown))).toBe(true);
    expect(r3.filter(own(personal)).every((t) => !t.hidden)).toBe(true);
    // Harder each time: round 3 hides more than round 2.
    expect(r3.filter((t) => t.hidden).length).toBeGreaterThan(r2.filter((t) => t.hidden).length);
  });

  it("the two halves of the MIDDLE share one review mark", () => {
    expect(["start", "middle1", "middle2", "end"].map((c) => reviewChunkOf(c as "start"))).toEqual(["start", "middle", "middle", "end"]);
  });
});

describe("question 3", () => {
  it("checks people, because and for example separately (any wording)", () => {
    expect(checkQ3("I think failure can be useful for young people because it teaches them. For example, when I failed my mock exam").all).toBe(true);
    expect(checkQ3("I think it is useful because it teaches. For example, I failed")).toMatchObject({ people: false, because: true, example: true, all: false });
    expect(checkQ3("Most people like it. For instance my friend")).toMatchObject({ people: true, because: false, example: true });
    expect(checkQ3("")).toMatchObject({ all: false });
    expect(Q3_AIM_SECONDS).toBe(30);
  });

  it("finds whole words only", () => {
    expect(heardPhrase("peoples", "people")).toBe(false);
    expect(heardPhrase("Because of this", "because")).toBe(true);
  });
});
