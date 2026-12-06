import { describe, expect, it } from "vitest";
import { b2Part2HappyDay } from "@/content/speaking/b2/part-2-happy-day";
import { listAllSpeakingTasks } from "@/content/speaking";
import { CARDS, DETAILS, MIDDLE_CUES, WORDS_PER_MINUTE, allDetailKeys, buildAnswer, chunkText, countWords, secondsFor } from "./answer";
import { fadedCues, hiddenShare, joinTokens, roundTokens } from "./rounds";
import { matchShare, passes, q3FrameCheck } from "./speech-match";
import { isCleanRun, lessonProperties, roundProperties } from "./round-log";
import { CLIENT_EVENT_NAMES } from "@/domain/analytics/events";

const example = Object.fromEntries(Object.entries(DETAILS).map(([k, v]) => [k, v.example]));

describe("master answer v6", () => {
  it("has a card for each of the 7 Part 2 tasks, in the plan's tiers", () => {
    expect(CARDS.map((c) => c.taskId).sort()).toEqual(listAllSpeakingTasks().filter((t) => t.part === 2 && t.level === "B2").map((t) => t.id).sort());
    expect(CARDS.filter((c) => c.tier === "easy")).toHaveLength(2);
    expect(CARDS.filter((c) => c.tier === "normal")).toHaveLength(3);
    expect(CARDS.filter((c) => c.tier === "hard").map((c) => c.title)).toEqual(["Working in a team", "A tradition"]);
  });

  it("builds the plan's happy-day answer word for word", () => {
    const a = buildAnswer(CARDS[0], "happy", example);
    expect(chunkText(a.start)).toBe(
      "I have had many happy days, but this one is special for me. It was the day when I got my IELTS exam result. This happened in 2020, when I was 17. I was at school with my parents.",
    );
    expect(chunkText(a.end)).toBe(
      "When I saw my result, I could not believe my eyes, because it was the score I had dreamed of. I was so happy that I could not sleep that night. Thanks to this result, I was accepted to university. That is why this was the happiest day of my life.",
    );
    expect(a.emergency.text).toBe("In the end, I got my result, and it was the happiest day of my life.");
  });

  it("flips to the bad set", () => {
    const a = buildAnswer(CARDS[1], "bad", example);
    expect(chunkText(a.end)).toContain("much lower than I had expected");
    expect(chunkText(a.end)).toContain("I was so upset that");
    expect(chunkText(a.end)).toContain("Because of this result, I was not accepted to university.");
    expect(chunkText(a.end)).toContain("worst day of my life.");
  });

  it("the MIDDLE never changes except for the team bridge line and the student's own details", () => {
    const base = chunkText(buildAnswer(CARDS[0], "happy", example).middle1);
    for (const card of CARDS) expect(chunkText(buildAnswer(card, card.set, example).middle1)).toBe(base);
    const plain = (c: (typeof CARDS)[number]) => chunkText(buildAnswer(c, "happy", example).middle2);
    const team = CARDS.find((c) => c.tier === "hard" && c.middleBridge)!;
    expect(plain(team)).toContain("My friends and I decided to prepare together, and my role was to check our speaking.");
    expect(plain(CARDS[0]).startsWith("I put a lot of effort")).toBe(true);
  });

  it("team: all three of us; tradition: its END line", () => {
    const team = buildAnswer(CARDS.find((c) => c.plural)!, "happy", example);
    expect(chunkText(team.end)).toContain("Thanks to this result, all three of us were accepted to university.");
    const bad = buildAnswer(CARDS.find((c) => c.plural)!, "bad", example);
    expect(chunkText(bad.end)).toContain("all three of us were not accepted");
    const trad = buildAnswer(CARDS.find((c) => c.endBridge)!, "happy", example);
    expect(chunkText(trad.end)).toContain("That evening, my whole family celebrated my result together at a big dinner, and what I enjoy most is that everyone feels proud of each other.");
  });

  it("the story is about 200 words and the Q1 sentence names what Q1 asks", () => {
    const a = buildAnswer(CARDS[0], "happy", example);
    const words = countWords([a.start, a.middle1, a.middle2, a.end].map(chunkText).join(" "));
    expect(words).toBeGreaterThan(170);
    expect(words).toBeLessThan(230);
    expect(secondsFor(words)).toBeLessThanOrEqual(110);
    expect(WORDS_PER_MINUTE).toBeGreaterThan(0);
  });

  it("at most 5 score lines per chunk, each with a reason", () => {
    for (const card of CARDS)
      for (const c of ["start", "middle1", "middle2", "end"] as const) {
        const scores = buildAnswer(card, card.set, example)[c].flatMap((s) => s.segments.filter((g) => g.kind === "score"));
        expect(scores.length).toBeLessThanOrEqual(5);
        for (const s of scores) expect(s.kind === "score" && s.reason.length).toBeGreaterThan(5);
      }
  });

  it("leaves unfilled details as labelled boxes, and Q sentences carry their badge", () => {
    const a = buildAnswer(CARDS[0], "happy", {});
    expect(a.start[1].segments.some((g) => g.kind === "detail" && !g.filled)).toBe(true);
    expect(a.start[1].q).toBe(1);
    expect(a.end.every((s) => s.q === 2)).toBe(true);
    expect(a.middle1.every((s) => s.q === undefined)).toBe(true);
    for (const card of CARDS) for (const k of allDetailKeys(card)) expect(DETAILS[k]).toBeDefined();
  });

  it("has one cue per MIDDLE sentence", () => {
    const a = buildAnswer(CARDS[0], "happy", example);
    expect(MIDDLE_CUES).toHaveLength(a.middle1.length + a.middle2.length);
    const text = [...a.middle1, ...a.middle2].map((s) => s.text.toLowerCase());
    MIDDLE_CUES.forEach((cue, i) => expect(text[i]).toContain(cue));
  });
});

describe("rounds", () => {
  const sentences = ["Back in 9th grade, my teacher advised me to learn a foreign language.", "Although it was not easy, I studied."];
  it("round 1 hides nothing, round 2 is first letters, round 3 hides every word (harder each time)", () => {
    expect(hiddenShare(roundTokens(sentences, 1))).toBe(0);
    const r2 = roundTokens(sentences, 2)[0].map((t) => t.shown).join(" ");
    expect(r2).toBe("B in 9th g, my t a me to l a f l.");
    // th/sh/ch/wh/ph keep both letters; numbers and ordinals stay whole; short words are not hidden.
    const r2b = roundTokens(["The children thought 2020 was shorter."], 2)[0];
    expect(r2b.map((t) => t.shown).join(" ")).toBe("The ch th 2020 was sh.");
    expect(r2b.filter((t) => t.hidden).map((t) => t.word)).toEqual(["children", "thought", "shorter."]);
    // Round 3: every word hidden whole, punctuation kept; more hidden than round 2.
    expect(hiddenShare(roundTokens(sentences, 3))).toBe(1);
    expect(roundTokens(["Back in 9th grade, I tried."], 3)[0].map((t) => t.shown)).toEqual(["____", "__", "___", "_____,", "__", "_____."]);
    expect(hiddenShare(roundTokens(sentences, 3))).toBeGreaterThan(hiddenShare(roundTokens(sentences, 2)));
  });
  it("keeps cue words visible and fades cues with practice", () => {
    const t = roundTokens(sentences, 3, new Set(["teacher"]))[0];
    expect(t.find((x) => x.word === "teacher")?.shown).toBe("teacher");
    expect(fadedCues(MIDDLE_CUES, 0)).toHaveLength(7);
    expect(fadedCues(MIDDLE_CUES, 1).length).toBeLessThan(7);
    expect(fadedCues(MIDDLE_CUES, 3)).toHaveLength(0);
  });
  it("join round shows one cue per sentence", () => {
    const join = joinTokens(["My teacher helped me.", "Although it was hard, I tried."], ["teacher", "although"]);
    expect(join.map((s) => s.filter((t) => t.cue).map((t) => t.word))).toEqual([["teacher"], ["Although"]]);
  });
});

describe("speech check", () => {
  const said = "I put a lot of effort into my studies but sometimes I wanted to give up";
  it("passes at about 80% of the words, in order", () => {
    expect(passes(said, said)).toBe(true);
    expect(passes(said, "i put a lot of effort into my studies but sometimes i wanted to give")).toBe(true);
    expect(passes(said, "i put a lot of effort")).toBe(false);
    expect(matchShare("", "anything")).toBe(1);
  });
  it("checks the three steps of the Q3 frame", () => {
    expect(q3FrameCheck("I think people can learn from failure because it shows weak points. For example, my mock exam.").all).toBe(true);
    expect(q3FrameCheck("In my story I failed my mock exam").all).toBe(false);
    expect(q3FrameCheck("I think people can learn because it helps").example).toBe(false);
  });
});

describe("logging", () => {
  it("round events are accepted analytics names and carry peeks, retries and timing", () => {
    expect(CLIENT_EVENT_NAMES).toContain("part2_round_done");
    expect(CLIENT_EVENT_NAMES).toContain("part2_lesson_done");
    const stats = { lesson: "2", chunk: "start", round: 3, peeks: 2, retries: 1, ms: 12345.6, matchPct: 85, method: "speech" as const, card: "b2-part2-happy-day" };
    expect(roundProperties(stats)).toMatchObject({ peeks: 2, retries: 1, ms: 12346, match_pct: 85, clean: false });
    expect(isCleanRun({ peeks: 0, retries: 0 })).toBe(true);
    // Item 31: key-phrase taps are logged per round and per lesson (0 when not counted).
    expect(roundProperties({ ...stats, phraseTaps: 4 })).toMatchObject({ phrase_taps: 4 });
    expect(roundProperties(stats)).toMatchObject({ phrase_taps: 0 });
    expect(lessonProperties({ lesson: "3", ms: 1000, peeks: 1, retries: 0, rounds: 3, phraseTaps: 6 })).toMatchObject({ phrase_taps: 6 });
    expect(b2Part2HappyDay.id).toBe("b2-part2-happy-day");
  });
});
