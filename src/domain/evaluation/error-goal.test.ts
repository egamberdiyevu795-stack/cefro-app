import { describe, expect, it } from "vitest";
import { errorExampleGoal, repeatedPatterns } from "./error-goal";

const articleError = { quote: "is very hot topic", correction: "is a very hot topic", type: "grammar", pattern: "Missing article" };
const articleError2 = { quote: "I have car", correction: "I have a car", type: "grammar", pattern: "Missing article" };
const oneOff = { quote: "he go home", correction: "he goes home", type: "grammar", pattern: "" };
const rule = "Use 'a' before a singular noun: 'a hot topic'.";
const patterns = [{ name: "Missing article", rule }];

describe("errorExampleGoal: a goal comes from a repeated error pattern only", () => {
  it("uses the named pattern and its rule when two errors belong to it", () => {
    const goal = errorExampleGoal({ errors: [articleError, articleError2], error_patterns: patterns }, "grammar");
    expect(goal?.objective).toBe(`Shu turdagi xatoni takrorlamang: Missing article. ${rule}`);
    expect(goal?.success_check).toBe("Javobingizda bu turdagi xato boshqa yo’q: Missing article.");
  });

  it("never picks a single one-off error: not one without a pattern, and not a pattern with only one error", () => {
    expect(errorExampleGoal({ errors: [oneOff], error_patterns: [] }, "grammar")).toBeNull();
    expect(errorExampleGoal({ errors: [{ quote: "make a photo", correction: "take a photo", type: "vocabulary", pattern: "" }] }, "vocabulary")).toBeNull();
    expect(errorExampleGoal({ errors: [articleError], error_patterns: patterns }, "grammar")).toBeNull();
    // A one-off error listed before a repeated pattern does not get picked either.
    const goal = errorExampleGoal({ errors: [oneOff, articleError, articleError2], error_patterns: patterns }, "grammar");
    expect(goal?.objective).toContain("Missing article");
    expect(goal?.objective).not.toContain("goes");
  });

  it("counts a pattern's errors of that skill only", () => {
    const vocab = { ...articleError, type: "vocabulary" };
    expect(errorExampleGoal({ errors: [articleError, vocab], error_patterns: patterns }, "grammar")).toBeNull();
    expect(repeatedPatterns({ errors: [articleError, articleError2, vocab], error_patterns: patterns }).map((r) => r.errors.length)).toEqual([3]);
  });

  it("is null for fluency, cohesion and pronunciation, and when there are no errors", () => {
    expect(errorExampleGoal({ errors: [articleError, articleError2], error_patterns: patterns }, "fluency")).toBeNull();
    expect(errorExampleGoal({ errors: [articleError, articleError2], error_patterns: patterns }, "pronunciation")).toBeNull();
    expect(errorExampleGoal({ errors: [] }, "grammar")).toBeNull();
    expect(errorExampleGoal({}, "grammar")).toBeNull();
  });
});
