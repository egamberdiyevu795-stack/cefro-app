import { describe, expect, it } from "vitest";
import { ADDED_IDS, LADDER, LESSON_KEYS, middleCue, bridgeLines, emergencyExit, helpLines, ladderAnswer, ladderCard, textOf } from "@/domain/part2/ladder";
import { LESSON_FLOWS, RULES, getLessonFlow, type IntroContext, type LessonContext } from "./index";
import { finalCard } from "./part2-lesson-8";

const intro: IntroContext = { exam: { kind: "days", days: 7, minutesPerDay: 10 } };
const ctx = (i: Partial<IntroContext> = {}, extra: Partial<LessonContext> = {}): LessonContext => ({
  intro: { ...intro, ...i },
  details: { exam: "IELTS", year: "2020", age: "17", place: "school", people: "my parents" },
  extras: { grade: "9th", hours: "2", university: "Westminster" },
  roundPeeks: {},
  answers: {},
  mistakes: {},
  ...extra,
});

describe("lessons 6, 7 and 8", () => {
  const l6 = () => getLessonFlow("part-2-lesson-6")!;
  const visible = (c: LessonContext) => l6().screens.filter((sc) => !sc.skip?.(c));

  it("are in the lesson list, and lead into each other: AI test → bridge → practice → exam rules (23 Dec)", () => {
    const steps = LESSON_FLOWS.filter((f) => !f.step.startsWith("part-3")).map((f) => f.step);
    expect(steps.slice(-4)).toEqual(["part-2-lesson-8", "part-2-lesson-bridge", "part-2-lesson-6", "part-2-lesson-7"]);
    expect(getLessonFlow("part-2-lesson-5")!.next.href).toBe("/learn/part-2-lesson-8");
    expect(getLessonFlow("part-2-lesson-8")!.next.href).toBe("/learn/part-2-lesson-bridge");
    expect(l6().next.href).toBe("/learn/part-2-lesson-7");
    expect(getLessonFlow("part-2-lesson-7")!.next.href).toBe("/dashboard");
  });

  it("lesson 6 starts with 6.1 (no warm-up), which lists its two levels", () => {
    expect(l6().screens[0].id).toBe("l6-1");
    const card = l6().screens[0].items(ctx()).find((i) => i.kind === "card");
    expect(card && card.kind === "card" && card.lines.map((l) => l.text)).toEqual([
      "Oson · Trying and failing",
      "Qiyin · Team",
    ]);
  });

  it("two cards, one easy and one hard, on every plan (23 Dec)", () => {
    const speak = (c: LessonContext) => visible(c).filter((sc) => sc.id.endsWith("-speak")).length;
    expect(speak(ctx())).toBe(2);
    expect(speak(ctx({ exam: { kind: "tomorrow" } }))).toBe(2);
    expect(speak(ctx({ exam: { kind: "none" } }))).toBe(2);
    const pinned = visible(ctx({ exam: { kind: "tomorrow" } })).flatMap((sc) => (sc.pinned && sc.id.endsWith("-speak") ? [sc.pinned.taskId] : []));
    expect(pinned).toEqual(["b2-part2-trying-and-failing", "b2-part2-working-in-a-team"]);
  });

  it("every practice screen pins its real card; hard cards get their example only after preparation and speaking", () => {
    const ids = l6().screens.map((sc) => sc.id);
    for (const key of ["team"]) {
      const at = (name: string) => ids.indexOf(`l6-${key}-${name}`);
      expect([at("show"), at("prep"), at("speak")].every((n, i, all) => n >= 0 && (i === 0 || n > all[i - 1]))).toBe(true);
      expect(at("example")).toBe(-1);
    }
    for (const c of LADDER.filter((x) => LESSON_KEYS.includes(x.key))) expect(l6().screens.find((sc) => sc.id === `l6-${c.key}-speak`)?.pinned?.taskId).toBe(c.taskId);
  });

  it("the Team card shows its own story before the preparation and keeps the pinned marks ✗ ✗ ✓", () => {
    expect(l6().screens.find((sc) => sc.id === "l6-team-show")!.items(ctx()).some((i) => i.kind === "ladder-text")).toBe(true);
    expect(l6().screens.find((sc) => sc.id === "l6-team-show")!.pinned?.marks).toEqual(["cross", "cross", "check"]);
  });

  it("the middle never changes: every card has the same MIDDLE; the bridge adds one line at the start and ends at the closing", () => {
    const d = ctx();
    const middle = textOf([...ladderAnswer("happy", d.details, d.extras).middle1, ...ladderAnswer("happy", d.details, d.extras).middle2]);
    for (const c of LADDER) {
      const a = ladderAnswer(c.key, d.details, d.extras, "to plan our study");
      expect(textOf([...a.middle1, ...a.middle2])).toBe(middle);
    }
    const team = ladderAnswer("team", d.details, d.extras, "to plan our study");
    expect(team.start[1].text).toBe("The task was to prepare for IELTS with my friends Aziz and Sardor, and my role was to plan our study.");
    expect(textOf(team.end)).toContain("All three of us got the score we needed.");
    expect(textOf(team.end)).toContain("best team experience of my life");
    const tradition = ladderAnswer("tradition", d.details, d.extras);
    expect(tradition.start[1].text).toBe("In my family, we have a tradition of celebrating every big achievement together, with a big dinner at school.");
    expect(textOf(tradition.end)).toContain("That evening, my whole family celebrated my result together at a big dinner, and what I enjoy most is that everyone feels proud of each other.");
    // The added lines the example highlights exist in a hard card's answer.
    for (const id of ADDED_IDS) expect([...team.start, ...team.end].some((s) => s.id === id)).toBe(true);
    expect(bridgeLines("team", d.details, d.extras, "to plan our study").end).toContain("All three of us");
  });

  it("emergency exit and help: the bad set for failing, Q1 sentence only on normal cards, no help data for hard cards in prep", () => {
    const d = ctx();
    expect(emergencyExit("happy", d.details, d.extras)).toBe("In the end, I got my result, and it was the happiest day of my life.");
    expect(emergencyExit("failing", d.details, d.extras)).toBe("In the end, I got my result, and it was the worst day of my life.");
    expect(helpLines("happy", d.details, d.extras).join(" ")).toContain("many happy days");
    expect(helpLines("failing", d.details, d.extras).join(" ")).toContain("much lower than I had expected · upset · Because of · was not");
    expect(helpLines("advice", d.details, d.extras).some((l) => l.startsWith("1-savol:"))).toBe(true);
    expect(helpLines("happy", d.details, d.extras).some((l) => l.startsWith("1-savol:"))).toBe(false);
    expect(ladderCard("team").tier).toBe("hard");
  });

  it("P2-B4: the adaptation screens' button names the preparation it opens", () => {
    for (const key of ["team"]) {
      const label = l6().screens.find((sc) => sc.id === `l6-${key}-show`)!.button?.(ctx());
      expect(label).not.toBe("Gapirishni boshlash");
      expect(label).toContain("Tayyorlanishga o’tish");
    }
  });

  it("P2-B5: the lesson 0 roadmap shows no minutes until they are measured", async () => {
    const { PART2_LESSON_0 } = await import("./part2-lesson-0");
    const text = PART2_LESSON_0.screens.flatMap((sc) => sc.items(ctx())).map((i) => (i.kind === "msg" ? i.text : "")).join("\n");
    expect(text).not.toMatch(/daqiqa\)|~1 soat/);
    expect(text).toContain("6-dars — **Bepul AI tekshiruv**");
  });

  it("item 40: the MIDDLE cue fades with the ladder (key phrases, one cue word per sentence, then a peek)", () => {
    const d = ctx();
    expect(middleCue("happy", d.details, d.extras).tier).toBe("easy");
    expect(middleCue("happy", d.details, d.extras).phrases).toContain("put a lot of effort into");
    expect(middleCue("advice", d.details, d.extras).tier).toBe("normal");
    expect(middleCue("advice", d.details, d.extras).cues.split(" · ")).toHaveLength(7);
    expect(middleCue("team", d.details, d.extras).tier).toBe("hard");
  });

  it("the summary lists each finished card with its level and time", () => {
    const summary = l6().screens.at(-1)!.items(ctx({}, { practice: { happy: 118, team: 125 } })).find((i) => i.kind === "card");
    expect(summary && summary.kind === "card" && summary.lines.map((l) => l.text)).toEqual(["Happy day · Oson · 1:58", "Team · Qiyin · 2:05"]);
  });

  it("lesson 7: eight rules, the cheat sheet, the preparation rule says no writing and has no consequence line", () => {
    expect(RULES.map((r) => r.id)).toEqual(["exit", "bridge", "forgot", "blank", "q3", "grammar", "prep", "early"]);
    const l7 = getLessonFlow("part-2-lesson-7")!;
    expect(l7.screens[0].button?.(ctx())).toBe("Hammasini o’qib chiqdim");
    expect(l7.screens[0].cheatSheet).toBe(true);
    expect(l7.screens[0].items(ctx()).some((i) => i.kind === "rules")).toBe(true);
    const prep = RULES.find((r) => r.id === "prep")!;
    expect(prep.fix).toMatch(/Qog’ozga yozish mumkin emas/);
    expect(prep.consequence).toBeNull();
    for (const r of RULES) expect(JSON.stringify(r)).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("lesson 8 is the free “Yakuniy sinov”: intro → prep (on tap) → one exam-style answer → result next to lesson 6", () => {
    const l8 = getLessonFlow("part-2-lesson-8")!;
    expect(l8.screens.map((sc) => sc.id)).toEqual(["l8-1", "l8-prep", "l8-speak", "l8-result"]);
    expect(l8.screens.map((sc) => sc.button?.(ctx()))).toEqual(["Testni boshlash", "Gapirishni boshlash", "Davom etish", "7-darsga o’tish"]);
    // The card shows only once the student taps: the intro pins nothing.
    expect(l8.screens[0].pinned ?? l8.screens[0].pinnedFor).toBeUndefined();
    const items = l8.screens.flatMap((sc) => sc.items(ctx()));
    expect(items.find((i) => i.kind === "prep")).toMatchObject({ exam: true });
    expect(items.find((i) => i.kind === "practice")).toMatchObject({ exam: true });
    expect(items.some((i) => i.kind === "final-compare")).toBe(true);
    const last = l8.screens.at(-1)!;
    expect(last.finish).toBe(true);
    expect(last.items(ctx()).flatMap((i) => (i.kind === "msg" ? [i.text] : []))).toEqual([
      "Bu tekshiruv javobingiz strukturasini ko’radi. Grammatika va lug’atingizni baholamaydi.",
    ]);
    // No scored attempt: the lesson never links to a practice page (that calls the AI).
    expect(l8.next).toEqual({ href: "/learn/part-2-lesson-bridge", small: { label: "Keyinroq davom etaman", href: "/dashboard" } });
    expect(JSON.stringify(items)).not.toMatch(/practice\/speaking|lesson=8|baholanadi/);
  });

  it("with the free AI score open, lesson 8 goes straight to it: no second recording of the same answer (23 Dec)", () => {
    const l8 = getLessonFlow("part-2-lesson-8")!;
    const ai = ctx({}, { lesson7State: "ai" });
    expect(l8.screens.filter((sc) => !sc.skip?.(ai)).map((sc) => sc.id)).toEqual(["l8-1", "l8-result"]);
    expect(l8.screens.at(-1)!.items(ai).map((i) => i.kind)).toEqual(["msg"]);
    expect(l8.finishHref!(ai)).toBe("/practice/speaking/b2-part2-happy-day?lesson=7");
    // Without it (already used, over the limit) the free self-check stays.
    expect(l8.screens.filter((sc) => !sc.skip?.(ctx({}, { lesson7State: "used" })))).toHaveLength(4);
  });

  it("lesson 8's card: Happy day (the story's own topic) with nothing practised, else one not practised in lesson 6", () => {
    const pin = (practised?: string[]) => getLessonFlow("part-2-lesson-8")!.screens[1].pinnedFor!(ctx({}, practised ? { lesson6: { practised } } : {})).taskId;
    expect(finalCard(ctx())).toBe("happy");
    expect(pin()).toBe("b2-part2-happy-day");
    expect(pin(["happy", "advice", "team"])).toBe("b2-part2-goal-you-set");
    expect(pin(["happy", "advice", "goal"])).toBe("b2-part2-important-decision");
    expect(pin(LADDER.map((c) => c.key))).toBe("b2-part2-goal-you-set");
  });

  it("fresh state (P2-B1): lessons 6 and 8 start empty, every card and the test start grey at 0:00; the finished map is only on summary/result and lesson 7", () => {
    const c = ctx();
    for (const step of ["part-2-lesson-6", "part-2-lesson-7", "part-2-lesson-8"]) {
      const flow = getLessonFlow(step)!;
      for (const sc of flow.screens) {
        const empty = (x: typeof sc) => [x.boshi, x.ortasi, x.oxiri, x.savol3, x.timer];
        const speaking = sc.items(c).some((it) => it.kind === "practice");
        if (speaking) expect(sc.timer, `${sc.id}: one map while speaking (the recorder's)`).toBeUndefined();
        else if (sc.card || sc.id === "l6-1" || sc.id === "l8-1" || sc.id === "l8-prep") expect(empty(sc), sc.id).toEqual([undefined, undefined, undefined, undefined, 0]);
        else expect(empty(sc), sc.id).toEqual(["done", "done", "done", "done", 120]);
      }
    }
    const cards = new Set(getLessonFlow("part-2-lesson-6")!.screens.flatMap((s) => (s.card ? [s.card] : [])));
    expect(cards.size).toBe(2);
  });
});
