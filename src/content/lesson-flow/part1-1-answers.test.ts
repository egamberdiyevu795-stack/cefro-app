import { describe, expect, it } from "vitest";
import { bankQuestion, newAnswer, plainSentences, withoutOpening } from "./part1-1-answers";

describe("a whole sentence typed into a slot (15 Dec recording)", () => {
  it("does not repeat the sentence's opening", () => {
    const a = { ...newAnswer(), slots: { flat: "My home is a flat", four: "four" } };
    expect(plainSentences(bankQuestion(2), a)[0]).toBe("My home is a flat with four rooms, which is perfect for my family.");
  });
  it("leaves ordinary words alone", () => {
    expect(withoutOpening("small flat", "My home is a ")).toBe("small flat");
    expect(withoutOpening("a big house", "a ")).toBe("a big house");
    expect(withoutOpening("My home is a", "My home is a ")).toBe("My home is a"); // nothing would be left
  });
});
