import { describe, expect, it } from "vitest";
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { Q8Result } from "@/domain/evaluation/q8/result";
import { SHORTCUT_PRACTICE } from "@/content/lesson-flow/shortcut-flows";
import { getLessonFlow } from "@/content/lesson-flow";
import { LIVE_36_FLASH_FIXTURES } from "../../../test/fixtures/live-3.6-flash";
import { detectShortcuts, firings, isApproved, MAX_SHORTCUTS } from "./index";
import { SHORTCUT_COPY } from "./copy";
import { DETECTORS, NEAR_END_MS, RAN_OUT_MS, SHORT_MS } from "./detectors";
import { SHORTCUTS } from "./registry";
import type { ShortcutId, ShortcutInput } from "./types";

/** A real saved result with every question answered, changed per test. */
function ml(over: { statuses?: string[]; evidence?: string[]; level?: string; cap?: number; topicCap?: number; biggest?: MultilevelResult["scoring"]["biggest_fix"] } = {}): MultilevelResult {
  const base = structuredClone(LIVE_36_FLASH_FIXTURES["A2-b1-all-three"].runs[0].evaluation.result) as MultilevelResult;
  base.assessment.questions.forEach((q, i) => {
    (q as { status: string }).status = over.statuses?.[i] ?? "on_topic";
    q.evidence = over.evidence?.[i] ?? "";
  });
  base.scoring.zero_reason = null;
  if (over.level) (base.scoring as { language_level: string }).language_level = over.level;
  if (over.cap !== undefined) base.scoring.language_cap = over.cap;
  if (over.topicCap !== undefined) base.scoring.topic_cap = over.topicCap;
  if (over.biggest) base.scoring.biggest_fix = over.biggest;
  return base;
}
const NOT_COVERED = { kind: "feature", feature: "grammar" } as const;

function input(part: ShortcutInput["part"], result: MultilevelResult | null, over: Partial<ShortcutInput> = {}): ShortcutInput {
  return { part, ml: result, q8: null, transcript: "I have had many happy days. It was a good day. We went to the park. In the end I was tired.", durationMs: 100_000, prompts: [], q3Kind: null, ...over };
}
function q8(over: { coverage?: string; against?: number; dependence?: string; spans?: string[]; ratio?: number } = {}): Q8Result {
  return {
    scoring: {
      zero_reason: null,
      coverage: over.coverage ?? "both_sides",
      sides: { for: { covered: 2, developed: 1 }, against: { covered: over.against ?? 2, developed: 1 } },
      dependence: over.dependence ?? "own_development",
    },
    overlap: { copied_spans: over.spans ?? [], copied_ratio: over.ratio ?? 0 },
  } as unknown as Q8Result;
}
const LONG = "Today I would like to talk about cars in cities. ".repeat(1) + "First, cars are fast and cheap for families who live far from the centre of the city. ".repeat(3) + "Second, traffic is a big problem in many places and it makes people tired every day. ".repeat(2);
const fires = (id: ShortcutId, i: ShortcutInput) => DETECTORS[id](i);

describe("the detectors, one per row of the plan's table", () => {
  it("every row has a detector, a spec, copy and a practice made of real screens (2–4 of them)", () => {
    const ids = Object.keys(DETECTORS) as ShortcutId[];
    expect(ids).toHaveLength(17);
    for (const id of ids) {
      expect(SHORTCUTS.find((s) => s.id === id), id).toBeTruthy();
      expect(SHORTCUT_COPY[id].title.length, id).toBeGreaterThan(0);
      const flow = getLessonFlow(`shortcut:${id}`);
      expect(flow, id).toBeTruthy();
      expect(flow!.screens.length, id).toBeGreaterThanOrEqual(2);
      expect(flow!.screens.length, id).toBeLessThanOrEqual(4);
      expect(flow!.screens.at(-1)!.finish, id).toBe(true);
      expect(SHORTCUT_PRACTICE[id], id).toHaveLength(flow!.screens.length);
    }
  });

  it("every shortcut has its Uzbek copy (approved), with no placeholder tag left", () => {
    for (const s of SHORTCUTS) {
      const c = SHORTCUT_COPY[s.id];
      for (const text of [c.title, c.sawLabel, c.cost, c.fix]) {
        expect(text.length, s.id).toBeGreaterThan(0);
        expect(text, s.id).not.toMatch(/TODO\(Umid\)|^\[/);
      }
    }
  });

  it("1.1: a question missing or answered in one bare sentence", () => {
    const r = ml({ statuses: ["on_topic", "minimal", "on_topic"], evidence: ["", "Yes.", ""] });
    expect(fires("p11_unanswered", input("1.1", r))).toMatchObject({ quote: "Yes.", evidence: "Q2 status minimal" });
    expect(fires("p11_unanswered", input("1.1", ml()))).toBeNull();
    expect(fires("p11_unanswered", input("1.2", r))).toBeNull();
  });

  it("1.1: the first sentence shares nothing with the question (a direct opener is fine)", () => {
    const prompts = ["Do you like cooking?", "What did you have for breakfast today?", "Tell me about your hometown."];
    const off = ml({ evidence: ["", "My brother plays football every weekend. He is very strong.", ""] });
    expect(fires("p11_first_sentence", input("1.1", off, { prompts }))?.quote).toBe("My brother plays football every weekend.");
    const direct = ml({ evidence: ["", "I usually have tea and bread. It is nice.", ""] });
    expect(fires("p11_first_sentence", input("1.1", direct, { prompts }))).toBeNull();
    const onQuestion = ml({ evidence: ["", "This morning I had eggs for breakfast. It was tasty.", ""] });
    expect(fires("p11_first_sentence", input("1.1", onQuestion, { prompts }))).toBeNull();
  });

  it("1.1: language at A2 (cap 4)", () => {
    const r = ml({ level: "A2", cap: 4 });
    (r.assessment.features.grammar as { level: string }).level = "A2";
    expect(fires("p11_language_a2", input("1.1", r))?.evidence).toMatch(/language A2 \(cap 4\)/);
    const above = ml({ level: "above_A2", cap: 5 });
    expect(fires("p11_language_a2", input("1.1", above))).toBeNull();
  });

  it("1.2: only one picture described, and the better-words count", () => {
    const one = ml({ evidence: ["The picture shows a man who is running in a park near the river.", "", ""] });
    expect(fires("p12_one_picture", input("1.2", one))?.evidence).toMatch(/both pictures said: false/);
    const both = ml({ evidence: ["The first picture depicts a crowded gym. In contrast, the second picture shows a peaceful park.", "", ""] });
    expect(fires("p12_one_picture", input("1.2", both))).toBeNull();
    expect(fires("p12_better_words", input("1.2", one))?.evidence).toMatch(/better words 0/);
    expect(fires("p12_better_words", input("1.2", both))).toBeNull();
  });

  it("1.2: Question 5 or 6 without the opening of its pattern", () => {
    const prompts = ["What can you see in these pictures?", "What are the advantages of indoor sports?", "Do you prefer outdoor sports or indoor sports?"];
    const wrong = ml({ evidence: ["", "Indoor sports are good.", "Outdoor sports."] });
    expect(fires("p12_wrong_template", input("1.2", wrong, { prompts }))?.evidence).toMatch(/Q5 is a sabab question/);
    const right = ml({ evidence: ["", "I believe the main advantage is that you can train in any weather.", "I prefer outdoor sports, mainly because the air is fresh."] });
    expect(fires("p12_wrong_template", input("1.2", right, { prompts }))).toBeNull();
  });

  it("2: Q3 time-out, own story (only on a general card), Q1, Q2, too short, off the card, language B1", () => {
    expect(fires("q3_time", input("2", ml({ statuses: ["on_topic", "on_topic", "missing"] }), { durationMs: RAN_OUT_MS }))?.quote).toBe("In the end I was tired.");
    const story = ml({ statuses: ["on_topic", "on_topic", "off_topic"], evidence: ["", "", "For me that day money was not important."] });
    expect(fires("q3_story", input("2", story, { q3Kind: "general" }))).toBeTruthy();
    expect(fires("q3_story", input("2", story, { q3Kind: "personal" }))).toBeNull();
    expect(fires("q3_story", input("2", story))).toBeNull();
    expect(fires("q1_details", input("2", ml({ statuses: ["missing", "on_topic", "on_topic"] })))?.quote).toBe("I have had many happy days.");
    expect(fires("q2_missing", input("2", ml({ statuses: ["on_topic", "missing", "on_topic"] })))?.evidence).toBe("Q2 missing");
    expect(fires("too_short", input("2", ml(), { durationMs: SHORT_MS - 20_000 }))?.quote).toBe("1:10 / 2:00");
    expect(fires("too_short", input("2", ml({ biggest: { kind: "question_coverage", question_id: 1 } }), { durationMs: 60_000 }))).toBeNull();
    expect(fires("story_off_card", input("2", ml({ statuses: ["off_topic", "on_topic", "on_topic"], evidence: ["A long story about my cat.", "", ""] }), { durationMs: 110_000 }))?.evidence).toMatch(/Q1 off_topic/);
    expect(fires("story_off_card", input("2", ml({ statuses: ["off_topic", "on_topic", "on_topic"] }), { durationMs: 40_000 }))).toBeNull();
    expect(fires("language_b1", input("2", ml({ level: "B1", cap: 2, topicCap: 4 })))?.evidence).toMatch(/language B1 \(cap 2\)/);
    expect(fires("language_b1", input("2", ml({ level: "B2", cap: 4, topicCap: 4 })))).toBeNull();
  });

  it("3: one side, the prompts read, no frame, and AGAINST not reached in time", () => {
    const base = input("3", null, { q8: q8({ coverage: "one_side", against: 0 }), transcript: LONG, durationMs: NEAR_END_MS });
    expect(fires("p3_one_side", base)?.evidence).toMatch(/one_side/);
    expect(fires("p3_against_late", base)?.evidence).toMatch(/against covered 0; speech 1:50/);
    expect(fires("p3_against_late", { ...base, durationMs: 60_000 })).toBeNull();
    expect(fires("p3_reads_prompts", { ...base, q8: q8({ dependence: "reads_prompts", spans: ["cars are fast"], ratio: 0.4 }) })?.evidence).toMatch(/reads_prompts; copied 40%/);
    expect(fires("p3_reads_prompts", base)).toBeNull();
    expect(fires("p3_no_intro_conclusion", { ...base, transcript: LONG.replace("Today I would like to talk about", "Cars") })?.evidence).toMatch(/no introduction keyword/);
    const framed = "Today I would like to talk about cars. " + "First, cars are fast and cheap for families who live far away from everything. ".repeat(6) + "To sum up, I believe cars are useful.";
    expect(fires("p3_no_intro_conclusion", { ...base, transcript: framed })).toBeNull();
  });

  it("a zero-band result fires nothing (the evaluator already says why)", () => {
    const zero = ml({ statuses: ["missing", "missing", "missing"] });
    zero.scoring.zero_reason = "no_point_addressed" as never;
    for (const s of SHORTCUTS.filter((x) => x.part === "2")) expect(s.detect(input("2", zero, { durationMs: 10_000, q3Kind: "general" })), s.id).toBeNull();
  });
});

describe("which shortcuts a result shows", () => {
  it("only approved detectors are shown to students; the rest wait for Umid", () => {
    expect(isApproved("q1_details")).toBe(true);
    expect(isApproved("p11_unanswered")).toBe(true); // approved 6 Dec
    expect(isApproved("p11_first_sentence")).toBe(false); // waits for the review CSV
    const prompts = ["Do you like cooking?", "What did you have for breakfast today?", "Tell me about your hometown."];
    const off = ml({ evidence: ["", "My brother plays football every weekend. He is very strong.", ""] });
    expect(firings(input("1.1", off, { prompts })).map((f) => f.spec.id)).toContain("p11_first_sentence");
    expect(detectShortcuts(input("1.1", off, { prompts }))).toEqual([]);
    const r = ml({ statuses: ["on_topic", "minimal", "on_topic"], evidence: ["", "Yes.", ""] });
    expect(detectShortcuts(input("1.1", r)).map((s) => s.id)).toEqual(["p11_unanswered"]);
  });

  it("up to two, by the fastest-gain rule: answer-everything first, then structure, then language", () => {
    // Q1 missing (tier 1) and a short answer (tier 2) and language B1 (tier 3), all firing together.
    const r = ml({ statuses: ["missing", "on_topic", "on_topic"], level: "B1", cap: 2, topicCap: 4, biggest: NOT_COVERED });
    const all = firings(input("2", r, { durationMs: 60_000 })).map((f) => f.spec.id);
    expect(all).toEqual(["q1_details", "too_short", "language_b1"]);
    expect(MAX_SHORTCUTS).toBe(2);
    expect(detectShortcuts(input("2", r, { durationMs: 60_000 })).map((s) => s.id)).toEqual(["q1_details", "too_short"]);
  });

  it("a shortcut carries what we saw, the cost, the fix, the words and its practice step", () => {
    const [card] = detectShortcuts(input("2", ml({ statuses: ["missing", "on_topic", "on_topic"] })));
    expect(card).toMatchObject({ id: "q1_details", saw: { quote: "I have had many happy days." }, practiceStep: "shortcut:q1_details", lesson: { step: "part-2-lesson-2" } });
    expect(card.words).toContain("I have had many");
  });
});

describe("the review sheet for Umid", () => {
  it("one row per firing (approved or not), CSV quoted, last two columns left empty", async () => {
    const { reviewRows, toCsv, summary } = await import("./review");
    const evaluation = { ...ml({ statuses: ["on_topic", "minimal", "on_topic"], evidence: ["", 'He said "yes", then left.', ""] }), kind: "multilevel", rubric_id: "multilevel-q1-3", part: 1 } as MultilevelResult;
    const rows = reviewRows([
      { id: "a1", task: { part: 1, level: "A2", prompts: ["Do you like cooking?", "Where do you live?", "What is your name?"] }, evaluation, transcript: "x", durationMs: 30_000 },
      { id: "a2", task: { part: 1, level: "A2", prompts: [] }, evaluation: null, transcript: "", durationMs: 0 },
    ]);
    expect(rows.map((r) => [r.attempt, r.part, r.detector, r.approved])).toContainEqual(["a1", "1.1", "p11_unanswered", true]);
    const csv = toCsv(rows);
    expect(csv.split("\n")[0]).toBe("attempt,part,detector,approved,evidence,what_the_student_said,right_or_wrong,note");
    expect(csv).toContain('"He said ""yes"", then left."');
    expect(csv.split("\n")[1]).toMatch(/,,$/);
    expect(summary(rows).find((l) => l.startsWith("p11_unanswered"))).toMatch(/1 firing\(s\), 9 more needed/);
  });
});
