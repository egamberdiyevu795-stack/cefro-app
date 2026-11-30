import { describe, expect, it } from "vitest";
import { MISTAKE_FALLBACK, MISTAKE_TITLES, SKILL_NAMES } from "@/content/copy/uz";
import { FEATURE_LABELS } from "@/domain/evaluation/multilevel/levels";
import { MISTAKE_TITLE_LIST, mistakeTitle } from "./mistake-titles";

describe("mistake titles: one fixed Uzbek list", () => {
  it("keeps a title from the list as it is (any case)", () => {
    for (const t of MISTAKE_TITLES) expect(mistakeTitle(t.title.toUpperCase(), t.type)).toBe(t.title);
  });

  it("maps the English names stored before 3.10.0 onto the list", () => {
    expect(mistakeTitle("Missing -s after he/she/it", "grammar")).toBe("Ega va kesim moslashuvi");
    expect(mistakeTitle("Past tense for past events", "grammar")).toBe("Fe’l zamoni");
    expect(mistakeTitle("Articles a / an / the", "grammar")).toBe("Artikllar (a, an, the)");
    expect(mistakeTitle("Wrong word choice", "vocabulary")).toBe("So’z tanlash");
    expect(mistakeTitle("Repeating the same word", "vocabulary")).toBe("Bir xil so’zni takrorlash");
  });

  it("falls back to one title per type, so nothing off the list ever shows", () => {
    expect(mistakeTitle("Something odd", "grammar")).toBe(MISTAKE_FALLBACK.grammar);
    expect(mistakeTitle("", "vocabulary")).toBe(MISTAKE_FALLBACK.vocabulary);
  });

  it("has unique titles, and the prompt list is exactly the titles", () => {
    expect(new Set(MISTAKE_TITLE_LIST).size).toBe(MISTAKE_TITLE_LIST.length);
    expect(MISTAKE_TITLE_LIST).toEqual(MISTAKE_TITLES.map((t) => t.title));
  });

  it("names every skill in Uzbek", () => {
    expect(FEATURE_LABELS).toEqual({
      grammar: SKILL_NAMES.grammar,
      vocabulary: SKILL_NAMES.vocabulary,
      pronunciation: SKILL_NAMES.pronunciation,
      fluency: SKILL_NAMES.fluency,
      cohesion: SKILL_NAMES.cohesion,
    });
    expect(Object.values(FEATURE_LABELS)).not.toContain("Grammar");
  });
});

describe("the evaluator is told to use them", () => {
  it("the Uzbek feedback rule lists every fixed title and the Uzbek skill names", async () => {
    const { studentLanguageRule } = await import("@/server/evaluation/prompts/feedback-rules");
    const rule = studentLanguageRule();
    for (const title of MISTAKE_TITLE_LIST) expect(rule).toContain(`"${title}"`);
    for (const name of [SKILL_NAMES.grammar, SKILL_NAMES.vocabulary, SKILL_NAMES.fluency, SKILL_NAMES.cohesion, SKILL_NAMES.pronunciation]) expect(rule).toContain(name);
    expect(rule).toContain("Keyingi qadam");
  });
});
