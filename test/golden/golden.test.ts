import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LIVE_36_FLASH_FIXTURES } from "../fixtures/live-3.6-flash";
import { importExport, fixtureOf } from "../../scripts/lib/golden-import.mjs";
import { recommendedLesson, type GoldenFixture } from "../../src/features/review/golden";
import { buildExport } from "../../src/features/review/export";
import { explainMultilevel } from "../../src/features/explain/explain";
import { anonStudentId } from "../../src/server/review/anon";
import type { ReviewRecord } from "../../src/features/review/types";
import type { MultilevelResult } from "../../src/domain/evaluation/multilevel/result";

/*
 * Golden tests (Umid, 6 Dec): every case the owner approved on the Tekshiruv page is a fixture in evals/golden/. Any change to
 * the rules (caps, explain, capLesson, shortcuts) or to the stored-result shape must still give the approved lesson, so the
 * app can never silently get worse. A "knownDisagreement" case is expected to fail until its rule is fixed (it.fails): when
 * it starts passing, clear the flag in its file.
 */
const DIR = path.join(__dirname, "..", "..", "evals", "golden");
const fixtures: GoldenFixture[] = fs.existsSync(DIR)
  ? fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")) as GoldenFixture)
  : [];

describe(`approved cases (${fixtures.length} in evals/golden)`, () => {
  it("the fixture folder exists (cases arrive with `npm run golden:import <export.json>`)", () => expect(fs.existsSync(DIR)).toBe(true));
  for (const fixture of fixtures) {
    const run = () => expect(recommendedLesson(fixture)?.step, `${fixture.id}: the approved lesson`).toBe(fixture.approved.lesson);
    if (fixture.knownDisagreement) it.fails(`${fixture.id}: known disagreement, expected to fail until the rule is fixed and approved (then clear the flag)`, run);
    else it(`${fixture.id} still recommends ${fixture.approved.lesson}`, run);
  }
});

// The same machinery on a case built in the test, so the suite proves it can catch a change even before the first real case.
function record(over: Partial<ReviewRecord> = {}): ReviewRecord {
  const result = structuredClone(LIVE_36_FLASH_FIXTURES["A2-b1-all-three"].runs[0].evaluation.result) as MultilevelResult;
  Object.assign(result.scoring, { topic_cap: 5, language_cap: 2, band: 2, band_max: 5, target_band: 4, meets_target: false, zero_reason: null });
  const explanation = explainMultilevel(result, "2");
  return {
    attemptId: "a",
    student: anonStudentId("u"),
    mockNo: 1,
    part: "2",
    attemptNo: 1,
    taskTitle: "T",
    state: "scored",
    transcript: "I like it.",
    durationMs: 60000,
    band: { band: 2, label: "Higher B1", bandMax: 5, targetBand: 4 },
    analysis: explanation.analysis,
    explanation,
    lesson: explanation.reasons[0].lesson,
    reviewable: true,
    label: { bandOk: true, wrongCap: null, note: null, lessonOk: true, lessonStep: null, at: "t" },
    flags: [],
    stored: { result, prompts: ["q1", "q2", "q3"] },
    ...over,
  };
}

describe("golden import", () => {
  it("an approved label becomes a fixture that passes today's rules", () => {
    const exported = buildExport([record()]);
    const fixture = fixtureOf(exported.parts[0]) as GoldenFixture;
    expect(fixture.approved.lesson).toBe(exported.parts[0].app!.lesson);
    expect(fixture.knownDisagreement).toBe(false);
    expect(recommendedLesson(fixture)?.step).toBe(fixture.approved.lesson);
  });

  it("a lesson the owner picked instead is the approved lesson, and the case is a known disagreement", () => {
    const base = record();
    const exported = buildExport([record({ label: { ...base.label!, lessonOk: false, lessonStep: "part-2-lesson-6" } })]);
    const fixture = fixtureOf(exported.parts[0]) as GoldenFixture;
    expect(fixture.approved.lesson).toBe("part-2-lesson-6");
    expect(fixture.knownDisagreement).toBe(fixture.appAtImport.lesson !== "part-2-lesson-6");
  });

  it("catches a change: the same stored result with a different binding cap no longer gives the approved lesson", () => {
    const fixture = fixtureOf(buildExport([record()]).parts[0]) as GoldenFixture;
    const changed = structuredClone(fixture);
    Object.assign((changed.storedResult as MultilevelResult).scoring, { topic_cap: 2, language_cap: 5, band: 2 });
    (changed.storedResult as MultilevelResult).assessment.questions[1] = { ...(changed.storedResult as MultilevelResult).assessment.questions[1], status: "missing", evidence: "" };
    expect(recommendedLesson(changed)?.step).not.toBe(fixture.approved.lesson);
  });

  it("skips cases that are not approved, and writes one file per approved case", () => {
    const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "golden-"));
    const base = record();
    const data = buildExport([record(), record({ part: "2", attemptNo: 2, label: { ...base.label!, lessonOk: null } }), record({ mockNo: 2, label: null })]);
    const out = importExport(data, dir);
    expect(out.written).toHaveLength(1);
    expect(out.skipped).toHaveLength(2);
    expect(fs.readdirSync(dir)).toHaveLength(1);
    expect(() => importExport({ format: "other" }, dir)).toThrow();
    fs.rmSync(dir, { recursive: true });
  });
});
