import { describe, expect, it } from "vitest";
import { chunkText } from "./answer";
import { Q3_AIM_SECONDS, checkQ3, chunkRoundTokens, chunkSentences, flipPairs, keyPhraseCount, keyWordsOf, middleSentences, reviewChunkOf, answerDetails } from "./chunk-rounds";
import { FILLER_WORDS } from "./rounds";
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

describe("rounds of a chunk (items 27 and 34)", () => {
  const CHUNKS = ["middle1", "middle2", "end"] as const;
  const core = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").toLowerCase();
  const sentencesOf = (chunk: (typeof CHUNKS)[number]) => chunkSentences(chunk, D, X);

  it("round 1 shows the full text", () => {
    for (const chunk of CHUNKS) expect(chunkRoundTokens(sentencesOf(chunk), 1).flat().every((t) => !t.hidden)).toBe(true);
  });

  it("round 2 hides only 1–2 words inside each key phrase; every other word, the student's own details too, stays visible", () => {
    for (const chunk of CHUNKS) {
      const sentences = sentencesOf(chunk);
      const words = keyWordsOf(sentences).flat();
      const tokens = chunkRoundTokens(sentences, 2).flat();
      expect(tokens).toHaveLength(words.length);
      const phrases = new Set(words.flatMap((w) => (w.phrase === undefined ? [] : [w.phrase])));
      expect(phrases.size).toBe(keyPhraseCount(sentences));
      for (const id of phrases) {
        const hidden = tokens.filter((_, i) => words[i].phrase === id && tokens[i].hidden);
        expect(hidden.length, `${chunk} phrase ${id}`).toBeGreaterThanOrEqual(1);
        expect(hidden.length, `${chunk} phrase ${id}`).toBeLessThanOrEqual(2);
        // Never a filler word ("the", "my", "of") while the phrase has a meaningful one.
        const phraseWords = words.filter((w) => w.phrase === id);
        if (phraseWords.some((w) => !FILLER_WORDS.has(core(w.word)))) for (const t of hidden) expect(FILLER_WORDS.has(core(t.word)), t.word).toBe(false);
      }
      // Outside key phrases nothing is hidden (the grade, hours and university are visible in round 2).
      expect(tokens.filter((_, i) => words[i].phrase === undefined).every((t) => !t.hidden)).toBe(true);
      expect(tokens.filter((t) => t.hidden).every((t) => t.key && /^_+[^\p{L}\p{N}]*$/u.test(t.shown))).toBe(true);
      expect(tokens.filter((t) => t.key).length).toBeGreaterThan(0);
    }
  });

  it("gap rotation: a retry hides a different word of the same phrase, and the gap positions come back round", () => {
    for (const chunk of CHUNKS) {
      const sentences = sentencesOf(chunk);
      const hiddenAt = (attempt: number) => chunkRoundTokens(sentences, 2, attempt).flat().map((t) => t.hidden);
      const words = keyWordsOf(sentences).flat();
      const phrases = [...new Set(words.flatMap((w) => (w.phrase === undefined ? [] : [w.phrase])))];
      for (let attempt = 0; attempt < 6; attempt++) {
        const now = hiddenAt(attempt);
        const next = hiddenAt(attempt + 1);
        for (const id of phrases) {
          const idx = words.map((w, i) => (w.phrase === id ? i : -1)).filter((i) => i >= 0);
          const pool = idx.filter((i) => !FILLER_WORDS.has(core(words[i].word)));
          // A phrase with a single hideable word cannot change; every other phrase hides different words on the next try.
          if (pool.length > 1) expect(idx.map((i) => now[i]), `${chunk} phrase ${id} try ${attempt}`).not.toEqual(idx.map((i) => next[i]));
        }
      }
      // Deterministic: the same try always hides the same words.
      expect(hiddenAt(3)).toEqual(hiddenAt(3));
    }
  });

  it("coverage: across retries every word of every key phrase is hidden at least once", () => {
    for (const chunk of CHUNKS) {
      const sentences = sentencesOf(chunk);
      const words = keyWordsOf(sentences).flat();
      const everHidden = words.map(() => false);
      // Five tries are enough for the longest phrase (ceil(candidates / gaps)).
      for (let attempt = 0; attempt < 5; attempt++) chunkRoundTokens(sentences, 2, attempt).flat().forEach((t, i) => (everHidden[i] ||= t.hidden));
      const missed = words.filter((w, i) => w.phrase !== undefined && !FILLER_WORDS.has(core(w.word)) && !everHidden[i]).map((w) => w.word);
      expect(missed, chunk).toEqual([]);
    }
  });

  it("round 3 shows the first letters of every word, the student's own details and the changing words too", () => {
    const rule = (t: { word: string; shown: string; hidden: boolean }) => {
      const c = core(t.word);
      if (c.length <= 3 || /^\d+(st|nd|rd|th)?$/i.test(c)) return !t.hidden && t.shown === t.word; // short words and numbers stay in full
      const keep = ["th", "sh", "ch", "wh", "ph"].includes(c.slice(0, 2).toLowerCase()) ? 2 : 1;
      return t.hidden && core(t.shown) === c.slice(0, keep); // only the first letter(s) show; punctuation stays
    };
    for (const chunk of CHUNKS) {
      const tokens = chunkRoundTokens(sentencesOf(chunk), 3).flat();
      expect(tokens.filter((t) => !rule(t)).map((t) => t.word), chunk).toEqual([]);
      // Words of 4+ letters are the ones that close: all of them, none of the others.
      expect(tokens.filter((t) => t.hidden).length).toBeGreaterThan(0);
    }
    // Own details get the same rule (no exceptions): the grade and hours are numbers, so they show in full by the number rule.
    const own = chunkRoundTokens(sentencesOf("middle1"), 3).flat().filter((t) => ["9th", "2"].includes(core(t.word)));
    expect(own.length).toBeGreaterThan(0);
    expect(own.every((t) => !t.hidden && t.shown === t.word)).toBe(true);
    // Round 3 is the same on every try (nothing rotates), and harder than round 2.
    expect(chunkRoundTokens(sentencesOf("end"), 3, 0)).toEqual(chunkRoundTokens(sentencesOf("end"), 3, 4));
    const r2 = chunkRoundTokens(sentencesOf("end"), 2).flat().filter((t) => t.hidden).length;
    expect(chunkRoundTokens(sentencesOf("end"), 3).flat().filter((t) => t.hidden).length).toBeGreaterThan(r2);
  });

  it("every round keeps the key phrases marked (also while their words are hidden)", () => {
    const keyOf = (round: 1 | 2 | 3) => chunkRoundTokens(sentencesOf("middle1"), round).flat().map((t) => !!t.key);
    expect(keyOf(2)).toEqual(keyOf(1));
    expect(keyOf(3)).toEqual(keyOf(1));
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
