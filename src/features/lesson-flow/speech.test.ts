import { describe, expect, it } from "vitest";
import { clock, firstLetterOnly, heardPhrase, hiddenInRound2, matchRatio, passes, roundWords } from "./speech";

describe("speech helpers", () => {
  it("passes a sentence at about 80% of its words", () => {
    const target = "I have had many happy days, but this one is special for me.";
    expect(passes(target, "i have had many happy days but this one is special for me")).toBe(true);
    // 11 of 13 words heard
    expect(matchRatio(target, "I have had many happy days but this one is special")).toBeCloseTo(11 / 13, 2);
    expect(passes(target, "I have had many happy days but this one is special")).toBe(true);
    expect(passes(target, "I have had many happy days")).toBe(false);
    expect(passes(target, "")).toBe(false);
  });

  it("counts a repeated word only as often as it was said", () => {
    expect(matchRatio("very very good", "very good")).toBeCloseTo(2 / 3, 2);
  });

  it("finds a word or phrase as whole words", () => {
    expect(heardPhrase("I think people can learn because it helps", "people")).toBe(true);
    expect(heardPhrase("for example when I failed", "for example")).toBe(true);
    expect(heardPhrase("peoples", "people")).toBe(false);
    expect(heardPhrase("Because of this", "because")).toBe(true);
  });

  it("round 2 hides grammar words and the student's own details; round 3 keeps first letters", () => {
    const sentence = [{ t: "I was at " }, { t: "school", k: "detail" as const }, { t: " with " }, { t: "my parents", k: "detail" as const }, { t: " when I saw the result." }];
    const list = roundWords(sentence);
    const hidden = hiddenInRound2(list);
    const hiddenWords = list.filter((_, i) => hidden[i]).map((w) => w.text);
    expect(hiddenWords).toEqual(expect.arrayContaining(["school", "my", "parents", "was", "at", "with"]));
    expect(hidden.filter(Boolean).length / list.length).toBeGreaterThanOrEqual(0.4);
    expect(firstLetterOnly("result.")).toBe("r··.");
    expect(firstLetterOnly("I")).toBe("I");
    expect(firstLetterOnly("days,")).toBe("d··,");
  });

  it("formats the timer as m:ss", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(15)).toBe("0:15");
    expect(clock(90)).toBe("1:30");
    expect(clock(120)).toBe("2:00");
  });
});
