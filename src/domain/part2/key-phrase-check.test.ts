import { describe, expect, it } from "vitest";
import { chunkSentences, keyWordsOf } from "./chunk-rounds";
import { KEY_PHRASE_SHARE, checkKeyPhrases, leniently } from "./speech-match";

const D = { exam: "IELTS", year: "2022", age: "17", place: "school", people: "my parents" };
const X = { grade: "9th", hours: "2", university: "Westminster" };
const words = keyWordsOf(chunkSentences("middle1", D, X)).flat();
const TEXT = "Back in 9th grade, my teacher advised me to learn a foreign language. At that time, I did not realise how important this advice was. If my teacher had not given me this advice, I would never have started learning English. Although it was not easy, I studied for 2 hours every day.";

describe("the speech check counts key phrases said (item 29)", () => {
  it("the whole text said: every key phrase is said, no word is missed", () => {
    const r = checkKeyPhrases(words, TEXT);
    expect(r.total).toBe(4);
    expect(r.said).toBe(4);
    expect(r.heard.every(Boolean)).toBe(true);
  });

  it("nothing said: no key phrase, every key-phrase word missed, other words are not checked", () => {
    const r = checkKeyPhrases(words, "football and tennis");
    expect(r.said).toBe(0);
    expect(r.heard.filter((_, i) => words[i].phrase === undefined).every(Boolean)).toBe(true);
    expect(r.heard.filter((_, i) => words[i].phrase !== undefined).some(Boolean)).toBe(false);
  });

  it("counts 3 of 4: one key phrase left out", () => {
    const r = checkKeyPhrases(words, TEXT.replace("Although it was not easy,", ""));
    expect(r.total).toBe(4);
    expect(r.said).toBe(3);
    const missed = words.filter((_, i) => !r.heard[i]).map((w) => w.word);
    // ("not" was heard elsewhere in the text: matching is lenient and does not follow the order.)
    expect(missed).toEqual(["Although", "it", "was", "easy,"]);
  });

  it("is lenient: a mishearing, a skipped small word, another order and numbers written as words still count", () => {
    expect(leniently("advised", "advise")).toBe(true);
    expect(leniently("important", "importent")).toBe(true);
    expect(leniently("9th", "ninth")).toBe(true);
    expect(leniently("2", "two")).toBe(true);
    expect(leniently("cat", "cut")).toBe(false); // short words must match exactly
    expect(leniently("started", "stopped")).toBe(false);
    const heard = TEXT.replace("advised me to learn", "advise to learn").replace("how important this advice was", "how importent was this advice");
    expect(checkKeyPhrases(words, heard).said).toBe(4);
    // Two thirds of a phrase's words is enough (KEY_PHRASE_SHARE), one third is not.
    expect(KEY_PHRASE_SHARE).toBeCloseTo(0.66);
    expect(checkKeyPhrases([{ word: "never", phrase: 0 }, { word: "have", phrase: 0 }, { word: "started", phrase: 0 }], "I never started").said).toBe(1);
    expect(checkKeyPhrases([{ word: "never", phrase: 0 }, { word: "have", phrase: 0 }, { word: "started", phrase: 0 }], "I started").said).toBe(0);
  });

  it("each heard word is used once: a word said once does not cover two words of a phrase", () => {
    const r = checkKeyPhrases([{ word: "step", phrase: 0 }, { word: "by", phrase: 0 }, { word: "step", phrase: 0 }], "step by");
    expect(r.heard).toEqual([true, true, false]);
  });
});
