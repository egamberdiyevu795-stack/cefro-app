import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LIVE_36_FLASH_FIXTURES } from "../fixtures/live-3.6-flash";
import { FIXTURE_FORMAT, findLongStrings, fixtureOf, importExport, MAX_STRING } from "../../scripts/lib/golden-import.mjs";
import type { GoldenFixture } from "../../src/features/review/golden";
import { buildExport } from "../../src/features/review/export";
import { explainMultilevel, explainQ8 } from "../../src/features/explain/explain";
import { courseSteps } from "../../src/features/explain/lesson-rule";
import type { ExamPartId } from "../../src/domain/speaking/exam-part";
import { anonStudentId } from "../../src/server/review/anon";
import type { ReviewRecord } from "../../src/features/review/types";
import type { MultilevelResult } from "../../src/domain/evaluation/multilevel/result";
import type { Q8Result } from "../../src/domain/evaluation/q8/result";
import { recommendedLesson } from "./synthesize";

/*
 * Golden tests (Umid, 6 Dec): every case the owner approved on the Tekshiruv page is a fixture in evals/golden/. Any change to
 * the rules (caps, explain, the lesson rule, shortcuts) or to the stored-result shape must still give the approved lesson, so the
 * app can never silently get worse. A "knownDisagreement" case is expected to fail until its rule is fixed (it.fails): when
 * it starts passing, clear the flag in its file.
 *
 * The repo is public: a fixture holds NO student text (scripts/lib/golden-import.mjs). The suite fails when one holds a
 * string longer than 60 characters outside the known keys, so a transcript or an evidence quote cannot be committed.
 */
const DIR = path.join(__dirname, "..", "..", "evals", "golden");
const fixtures: GoldenFixture[] = fs.existsSync(DIR)
  ? fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")) as GoldenFixture)
  : [];

describe(`approved cases (${fixtures.length} in evals/golden)`, () => {
  it("the fixture folder exists (cases arrive with `npm run golden:import <export.json>`)", () => expect(fs.existsSync(DIR)).toBe(true));

  for (const fixture of fixtures) {
    it(`${fixture.id}: holds no student text (no string over ${MAX_STRING} characters)`, () => {
      expect(fixture.format).toBe(FIXTURE_FORMAT);
      expect(findLongStrings(fixture)).toEqual([]);
      expect(Object.keys(fixture).sort()).toEqual(["appAtImport", "approved", "facts", "format", "id", "knownDisagreement", "part", "shortcuts"]);
    });
    const run = async () => expect((await recommendedLesson(fixture))?.step, `${fixture.id}: the approved lesson`).toBe(fixture.approved.lesson);
    if (fixture.knownDisagreement) it.fails(`${fixture.id}: known disagreement, expected to fail until the rule is fixed and approved (then clear the flag)`, run);
    else it(`${fixture.id} still recommends ${fixture.approved.lesson}`, run);
  }
});

const SECRET = "my grandmother lived near the sea in Samarkand";
const NOTE = "the student mentioned her cousin Dilnoza";

// The same machinery on cases built in the test, so the suite proves it can catch a change before the first real case.
/** A student who finished the part's course: the lesson is then the rule's exact or practice lesson (what a fixture keeps). */
const finished = (part: ExamPartId) => ({ done: Object.fromEntries(courseSteps(part).map((step) => [step, 1])) });

function record(over: Partial<ReviewRecord> = {}): ReviewRecord {
  const result = structuredClone(LIVE_36_FLASH_FIXTURES["A2-b1-all-three"].runs[0].evaluation.result) as MultilevelResult;
  Object.assign(result.scoring, { topic_cap: 5, language_cap: 2, band: 2, band_max: 5, target_band: 4, meets_target: false, zero_reason: null });
  result.assessment.questions[0].evidence = SECRET;
  result.assessment.errors = [
    { quote: `I go ${SECRET}`, correction: "x", type: "grammar", pattern: "Verb form" },
    { quote: "She go home", correction: "x", type: "grammar", pattern: "Verb form" },
    { quote: "one-off slip of the tongue", correction: "x", type: "vocabulary", pattern: "" },
  ] as MultilevelResult["assessment"]["errors"];
  result.assessment.error_patterns = [{ name: "Verb form", type: "grammar", rule: "Use -s with he/she/it in the present.", how_to_fix: "Check every verb." }] as MultilevelResult["assessment"]["error_patterns"];
  const explanation = explainMultilevel(result, "2", [], finished("2"));
  return {
    attemptId: "a",
    student: anonStudentId("u"),
    mockNo: 1,
    part: "2",
    attemptNo: 1,
    taskTitle: "T",
    state: "scored",
    transcript: `I like it, ${SECRET}.`,
    durationMs: 60000,
    band: { band: 2, label: "Higher B1", bandMax: 5, targetBand: 4 },
    analysis: explanation.analysis,
    explanation,
    shortcuts: [],
    lesson: explanation.lessons[0],
    reviewable: true,
    label: { bandOk: true, wrongCap: null, note: NOTE, lessonOk: true, lessonStep: null, quickWinOk: null, wrongQuickWins: [], at: "t" },
    flags: [],
    stored: { result, prompts: ["Describe a trip you took with your family last summer, please"] },
    ...over,
  };
}

async function q8Record(): Promise<ReviewRecord> {
  const { part3DemoEvaluation } = await import("../../src/server/demo/part3-demo");
  const { DEMO_PART3_KEY } = await import("../../src/server/demo/demo-mock");
  const result = structuredClone((await part3DemoEvaluation(DEMO_PART3_KEY))!.result) as Q8Result;
  Object.assign(result.scoring, { coverage_cap: 6, dependence_cap: 2, language_cap: 6, band: 2, band_max: 6, target_band: 5, meets_target: false, dependence: "heavily_dependent", zero_reason: null });
  result.assessment.prompt_dependence.level = "heavily_dependent";
  result.assessment.prompt_dependence.evidence = [SECRET];
  const explanation = explainQ8(result, [], finished("3"));
  return { ...record(), part: "3", explanation, analysis: explanation.analysis, lesson: explanation.lessons[0], band: { band: 2, label: "Higher B1", bandMax: 6, targetBand: 5 }, stored: { result, prompts: [] }, transcript: SECRET };
}

describe("golden import", () => {
  it("an approved label becomes a fixture that passes today's rules", async () => {
    const exported = buildExport([record()]);
    const fixture = fixtureOf(exported.parts[0]) as GoldenFixture;
    expect(fixture.approved.lesson).toBe(exported.parts[0].app!.lesson);
    expect(fixture.knownDisagreement).toBe(false);
    expect((await recommendedLesson(fixture))?.step).toBe(fixture.approved.lesson);
  });

  it("Part 3 too: the prompt-reading cap gives its lesson from the facts alone", async () => {
    const fixture = fixtureOf(buildExport([await q8Record()]).parts[0]) as GoldenFixture;
    expect(fixture.facts.kind).toBe("q8");
    expect(fixture.facts.dependence).toBe("heavily_dependent");
    expect((await recommendedLesson(fixture))?.step).toBe(fixture.approved.lesson);
  });

  it("PRIVACY: a fixture holds no transcript, evidence quote, error quote, note or task prompt", async () => {
    for (const r of [record(), await q8Record()]) {
      const fixture = fixtureOf(buildExport([r]).parts[0]) as GoldenFixture;
      const text = JSON.stringify(fixture);
      expect(text).not.toContain("grandmother");
      expect(text).not.toContain("Samarkand");
      expect(text).not.toContain("She go home");
      expect(text).not.toContain("slip of the tongue");
      expect(text).not.toContain("Dilnoza");
      expect(text).not.toContain("Describe a trip");
      expect(findLongStrings(fixture)).toEqual([]);
    }
    // What stays: the caps, the statuses, the repeated pattern's name and type (not the one-off error), the shortcuts, the lesson.
    const fixture = fixtureOf(buildExport([record()]).parts[0]) as GoldenFixture;
    expect(fixture.facts.scoring).toMatchObject({ topic_cap: 5, language_cap: 2, band: 2 });
    expect(fixture.facts.questions?.[0]).toEqual({ id: 1, status: expect.any(String) });
    expect(fixture.facts.errorPatterns).toEqual([{ name: "Verb form", type: "grammar", count: 2 }]);
  });

  it("the guard finds a string over 60 characters anywhere in a fixture, and ignores short ones", () => {
    const fixture = fixtureOf(buildExport([record()]).parts[0]) as GoldenFixture;
    expect(findLongStrings(fixture)).toEqual([]);
    expect(findLongStrings({ ...fixture, facts: { ...fixture.facts, leaked: ["x".repeat(61)] } })).toEqual(["$.facts.leaked[0]"]);
    expect(findLongStrings({ a: "x".repeat(60) })).toEqual([]);
    expect(findLongStrings({ note: "x".repeat(90) }, new Set(["note"]))).toEqual([]);
  });

  it("a lesson the owner picked instead is the approved lesson, and the case is a known disagreement", () => {
    const base = record();
    const exported = buildExport([record({ label: { ...base.label!, lessonOk: false, lessonStep: "part-2-lesson-6" } })]);
    const fixture = fixtureOf(exported.parts[0]) as GoldenFixture;
    expect(fixture.approved.lesson).toBe("part-2-lesson-6");
    expect(fixture.knownDisagreement).toBe(fixture.appAtImport.lesson !== "part-2-lesson-6");
  });

  it("catches a change: the same facts with another binding cap no longer give the approved lesson", async () => {
    const fixture = fixtureOf(buildExport([record()]).parts[0]) as GoldenFixture;
    const changed = structuredClone(fixture);
    Object.assign(changed.facts.scoring, { topic_cap: 2, language_cap: 5, band: 2 });
    changed.facts.questions = changed.facts.questions!.map((q, i) => (i === 1 ? { ...q, status: "missing" } : q));
    expect((await recommendedLesson(changed))?.step).not.toBe(fixture.approved.lesson);
  });

  it("skips cases that are not approved, and writes one fixture per approved case", () => {
    const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "golden-"));
    const base = record();
    const data = buildExport([record(), record({ part: "2", attemptNo: 2, label: { ...base.label!, lessonOk: null } }), record({ mockNo: 2, label: null })]);
    const out = importExport(data, dir);
    expect(out.written).toHaveLength(1);
    expect(out.skipped).toHaveLength(2);
    expect(fs.readdirSync(dir)).toHaveLength(1);
    const written = fs.readFileSync(path.join(dir, fs.readdirSync(dir)[0]), "utf8");
    expect(written).not.toContain("grandmother");
    expect(() => importExport({ format: "other" }, dir)).toThrow();
    fs.rmSync(dir, { recursive: true });
  });
});
