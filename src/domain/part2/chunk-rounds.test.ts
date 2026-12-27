import { describe, expect, it } from "vitest";
import { chunkText } from "./answer";
import { Q3_AIM_SECONDS, checkQ3, chunkRoundTokens, chunkSentences, flipPairs, keyWordsOf, middleSentences, reviewChunkOf, answerDetails } from "./chunk-rounds";
import { FILLER_WORDS, GAP_SHARE, ROUND_PASS_SHARE, ROUND_TRIES } from "./rounds";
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

  const hiddenAt = (chunk: (typeof CHUNKS)[number], attempt: number) => chunkRoundTokens(sentencesOf(chunk), 2, attempt).flat().map((t) => t.hidden);

  it("round 2 hides about a third of the text on every try, the same number each time", () => {
    for (const chunk of CHUNKS) {
      const sentences = sentencesOf(chunk);
      const total = keyWordsOf(sentences).flat().length;
      const n = Math.round(total * GAP_SHARE);
      expect([0, 1, 2].map((t) => hiddenAt(chunk, t).filter(Boolean).length), chunk).toEqual([n, n, n]);
      // A hidden word is drawn as underscores (its real width), its punctuation stays; every other word is as written.
      for (const t of chunkRoundTokens(sentences, 2, 1).flat()) expect(t.hidden ? /^_+[^\p{L}\p{N}]*$/u.test(t.shown) : t.shown === t.word).toBe(true);
    }
  });

  it("try 1 hides plain words (outside key phrases), try 2 key-phrase words, try 3 a mix of both", () => {
    for (const chunk of CHUNKS) {
      const words = keyWordsOf(sentencesOf(chunk)).flat();
      const split = (t: number) => {
        const h = hiddenAt(chunk, t);
        return { key: words.filter((w, i) => h[i] && w.phrase !== undefined).length, plain: words.filter((w, i) => h[i] && w.phrase === undefined).length };
      };
      const plainPool = words.filter((w) => w.phrase === undefined && !FILLER_WORDS.has(core(w.word))).length;
      const keyPool = words.filter((w) => w.phrase !== undefined && !FILLER_WORDS.has(core(w.word))).length;
      const n = Math.round(words.length * GAP_SHARE);
      const [t1, t2, t3] = [split(0), split(1), split(2)];
      expect(t1.plain, chunk).toBe(Math.min(n, plainPool)); // plain words first; key-phrase words only if they are too few
      expect(t2.key, chunk).toBe(Math.min(n, keyPool)); // key-phrase words first; plain ones added if they are too few
      expect(t3.key, chunk).toBeGreaterThan(0); // a mix
      expect(t3.plain, chunk).toBeGreaterThan(0);
    }
  });

  it("the three tries hide different words, and never a filler word", () => {
    for (const chunk of CHUNKS) {
      const sets = [0, 1, 2].map((t) => hiddenAt(chunk, t));
      expect(new Set(sets.map((h) => h.join())).size, chunk).toBe(3);
      const words = keyWordsOf(sentencesOf(chunk)).flat();
      for (const h of sets) expect(words.filter((w, i) => h[i] && FILLER_WORDS.has(core(w.word))).map((w) => w.word), chunk).toEqual([]);
    }
  });

  it("after the last try, 3 of 4 sentences said open the next round; fewer do not", () => {
    expect(ROUND_PASS_SHARE).toBe(0.75);
    expect(3 / 4 >= ROUND_PASS_SHARE).toBe(true);
    expect(2 / 4 >= ROUND_PASS_SHARE).toBe(false);
    expect(2 / 3 >= ROUND_PASS_SHARE).toBe(false); // 2 of 3 is not enough
    expect(3 / 3 >= ROUND_PASS_SHARE).toBe(true);
  });

  it("a try is deterministic, and the sets come round again after the third try", () => {
    expect(ROUND_TRIES).toBe(1); // 23 Dec: said once; extra tries still go through three word sets
    for (const chunk of CHUNKS) {
      expect(hiddenAt(chunk, 1)).toEqual(hiddenAt(chunk, 1));
      expect(hiddenAt(chunk, 3)).toEqual(hiddenAt(chunk, 0));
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
