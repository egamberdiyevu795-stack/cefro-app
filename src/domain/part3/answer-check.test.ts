import { describe, expect, it } from "vitest";
import { checkAnswer, checkConclusion, checkPoint, decodePrep, decodeTake, encodePrep, encodeTake, hintsFor, isRepeated, novelShare, reasonCount } from "./answer-check";

const CARD = "Public transport in cities should be free. less traffic cleaner air helps poor families very expensive for the government buses become overcrowded higher taxes for everyone";
const GOOD =
  "These days many people argue that public transport should be free. There are good arguments on both sides. On the one hand those who agree say that free buses reduce the number of cars on our roads. This is important because children and workers get to school and jobs easily. What's more fares hurt the poorest households which means that money stays at home. On the other hand those who disagree also have a point. First of all someone must pay for drivers and fuel. This is because ticket money pays salaries. Taking everything into account I believe that the advantages are more important because every citizen needs a way to travel.";

describe("Part 3 free checks", () => {
  it("lesson 3.3: a full sentence needs more than the point's own words; a reason needs because / which means", () => {
    expect(checkPoint("Free buses help poor families, which means that children can go to school.", "helps poor families")).toEqual({ full: true, reason: true, onlyPoint: false });
    expect(checkPoint("helps poor families", "helps poor families")).toMatchObject({ full: false, onlyPoint: true });
    expect(checkPoint("Free buses can help poor families a lot", "helps poor families")).toEqual({ full: true, reason: false, onlyPoint: false });
    expect(checkPoint("because", "helps poor families").reason).toBe(true);
    expect(checkPoint("", "helps poor families")).toEqual({ full: false, reason: false, onlyPoint: false });
  });

  it("counts every because and which means", () => {
    expect(reasonCount("This is because A, which means that B. Because C")).toBe(3);
    expect(reasonCount("nothing here")).toBe(0);
  });

  it("lesson 4.4: both sides, two reasons, the conclusion and the student's own words", () => {
    expect(checkAnswer(GOOD, CARD)).toEqual({ both: true, reasons: true, conclusion: true, own: true });
    expect(checkAnswer("less traffic cleaner air helps poor families very expensive for the government", CARD)).toEqual({ both: false, reasons: false, conclusion: false, own: false });
    expect(checkAnswer("On the other hand it is good because it helps.", CARD).reasons).toBe(false);
  });

  it("reading the card back is not 'own words', a short answer is not judged as repeated", () => {
    const read = `${CARD} ${CARD}`;
    expect(novelShare(read, CARD)).toBe(0);
    expect(isRepeated(read, CARD)).toBe(true);
    expect(isRepeated("less traffic", CARD)).toBe(false);
    expect(isRepeated(GOOD, CARD)).toBe(false);
  });

  it("lesson 4.5: the other side's word and 'because'", () => {
    expect(checkConclusion("Taking everything into account I believe that the disadvantages are more important because it costs money", "disadvantages")).toBe(true);
    expect(checkConclusion("the disadvantages are more important", "disadvantages")).toBe(false);
    expect(checkConclusion("the advantages are more important because", "disadvantages")).toBe(false);
  });

  it("a take and a preparation survive being kept as short ids", () => {
    const take = { seconds: 111.6, peeks: 2, heard: true, checks: { both: true, reasons: false, conclusion: true, own: true }, repeated: false };
    expect(decodeTake(encodeTake(take))).toEqual({ ...take, seconds: 112 });
    expect(decodeTake("nonsense")).toBeNull();
    const prep = { side: "disadvantages" as const, forPicks: [0, 2], againstPicks: [1], auto: true };
    expect(decodePrep(encodePrep(prep))).toEqual(prep);
    expect(decodePrep(encodePrep({ side: "advantages", forPicks: [], againstPicks: [], auto: false }))).toEqual({ side: "advantages", forPicks: [], againstPicks: [], auto: false });
    expect(decodePrep(undefined)).toBeNull();
  });

  it("hints: short under 1:30, no conclusion over 2:00, one side, repeated", () => {
    const ok = { seconds: 115, peeks: 0, heard: true, checks: { both: true, reasons: true, conclusion: true, own: true }, repeated: false };
    expect(hintsFor(ok)).toEqual([]);
    expect(hintsFor({ ...ok, seconds: 89 })).toEqual(["short"]);
    expect(hintsFor({ ...ok, seconds: 125, checks: { ...ok.checks, conclusion: false } })).toEqual(["noConclusion"]);
    expect(hintsFor({ ...ok, seconds: 119, checks: { ...ok.checks, conclusion: false } })).toEqual([]);
    expect(hintsFor({ ...ok, checks: { ...ok.checks, both: false }, repeated: true })).toEqual(["oneSide", "repeated"]);
  });
});
