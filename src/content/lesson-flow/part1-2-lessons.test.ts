import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LESSON_FLOWS, getLessonFlow, type Item, type LessonContext } from "./index";
import {
  BETTER_WORDS,
  MODEL_A,
  PAIRS,
  PATTERNS,
  PART12_STEPS,
  SAY_QUESTIONS,
  TYPE_SET_1,
  checkPicture,
  keysHeard,
  pictureTaskPassed,
  decodeFollowUp,
  decodePicture,
  decodeQuiz,
  encodeFollowUp,
  encodePicture,
  encodeQuiz,
  part12Open,
  plainText,
} from "./part1-2-pieces";
import { clearLessonRetryResults, isProgressStep, parseResume } from "@/domain/lessons/progress";

const ctx = (answers: Record<string, string> = {}): LessonContext => ({
  intro: { exam: { kind: "days", days: 7, minutesPerDay: 10 } },
  details: {},
  extras: {},
  roundPeeks: {},
  answers,
  mistakes: {},
});

const STEPS = ["part-1-2-lesson-0", "part-1-2-lesson-1", "part-1-2-lesson-2", "part-1-2-lesson-3"];
const flow = (step: string) => getLessonFlow(step)!;
const screen = (step: string, id: string) => flow(step).screens.find((s) => s.id === id)!;
/** Everything a screen shows, as text: messages, cards, options and piece data (`**bold**` marks removed). */
const shown = (step: string, id: string, c: LessonContext = ctx()) => JSON.stringify(screen(step, id).items(c)).replace(/\*\*/g, "");
const msgsOf = (items: Item[]) => items.flatMap((i) => (i.kind === "msg" ? [i] : []));

/** Text drawn by the pieces themselves (Part12Pieces.tsx). */
const PIECE_TEXT = [
  "MISOL",
  "4-savol · Rasm savoli",
  "O’zbekcha",
  "Keyingi misol",
  "O’qish",
  "Aytish",
  "Ko’rish",
  "Oddiy → yaxshiroq",
  "Joy so’zlari",
  "Vaqt belgilari",
  "0:15 → Ikkinchi rasm",
  "0:30 → Farq",
  "Ikkinchi rasmga o’z vaqtida o’tdingiz",
  "Tezkor savollar",
  "Vaqtni boshlash",
  "Tayyorlanishni boshlash",
  "Skeletni ko’rish",
  "Yozuvimni tinglash",
  "Davom etish",
  "Keyinroq davom etaman",
  "/ 6 to’g’ri",
];

describe("Part 1.2 lessons 0–3 (E1)", () => {
  it("are registered before Part 2, in order, and lead into each other", () => {
    const steps = LESSON_FLOWS.map((f) => f.step);
    expect(steps.slice(0, 6)).toEqual(["intro", "speaking-intro", ...STEPS]);
    expect(STEPS.map((s) => flow(s).title)).toEqual(["Part 1.2 · 0-dars", "Part 1.2 · 1-dars", "Part 1.2 · 2-dars", "Part 1.2 · 3-dars"]);
    expect(STEPS.map((s) => flow(s).number)).toEqual([0, 1, 2, 3]);
    expect(STEPS.map((s) => flow(s).next.href)).toEqual(["/learn/part-1-2-lesson-1", "/learn/part-1-2-lesson-2", "/learn/part-1-2-lesson-3", "/learn/part-1-2-lesson-4"]);
    expect(PART12_STEPS.slice(0, 4)).toEqual(STEPS);
  });

  it("has the spec's screens in order, with the spec's buttons", () => {
    const ids = (s: string) => flow(s).screens.map((sc) => sc.id);
    expect(ids("part-1-2-lesson-0")).toEqual(["p12-0-1", "p12-0-2"]); // v2 (28 Dec): no roadmap screen
    expect(ids("part-1-2-lesson-1")).toEqual(["p12-1-1", "p12-1-2", "p12-1-3", "p12-1-4", "p12-1-5", "p12-1-6", "p12-1-done"]);
    expect(ids("part-1-2-lesson-2")).toEqual(["p12-2-1", "p12-2-2", "p12-2-3", "p12-2-4-r1", "p12-2-4-r2", "p12-2-4-r3", "p12-2-5", "p12-2-6", "p12-2-done"]);
    expect(ids("part-1-2-lesson-3")).toEqual([
      "p12-3-1", "p12-3-2",
      "p12-3-3-sabab", "p12-3-3-tanlash", "p12-3-3-ozim",
      "p12-3-4-sabab", "p12-3-4-tanlash", "p12-3-4-ozim",
      "p12-3-5-1", "p12-3-5-2", "p12-3-5-3",
      "p12-3-done",
    ]);
    const buttons = (s: string) => flow(s).screens.map((sc) => sc.button?.(ctx()) ?? null);
    expect(buttons("part-1-2-lesson-0")).toEqual(["Usul qanday?", "Davom etish"]);
    expect(buttons("part-1-2-lesson-1")).toEqual(["Boshladik!", "Davom etish", "2-sir", null, "Keyingisi", "Davom etish", "2-darsga o’tish"]);
    expect(buttons("part-1-2-lesson-2")).toEqual(["Skeletni ko’rish", "Misolni ko’rish", "Yodlashni boshlash", "Davom etish", "Davom etish", "Davom etish", "Davom etish", "Davom etish", "3-darsga o’tish"]);
    expect(buttons("part-1-2-lesson-3")).toEqual([
      "Mashq qilish", "Qoliplarni ko’rish", "Keyingisi", "Keyingisi", "Yodlashni boshlash", "Davom etish", "Davom etish", "Davom etish", "Keyingi savol", "Keyingi savol", "Davom etish", "4-darsga o’tish",
    ]);
    expect(STEPS.slice(1).map((s) => flow(s).next.small?.label ?? null)).toEqual(["Keyinroq davom etaman", "Keyinroq davom etaman", "Keyinroq davom etaman"]);
    expect(flow("part-1-2-lesson-3").screens.filter((sc) => sc.title).map((sc) => sc.title)).toEqual(["Qolip 1/3", "Qolip 2/3", "Qolip 3/3"]);
  });

  it("every screen's text is locked to the approved copy (snapshot; the copy is pasted exactly as supplied)", () => {
    for (const step of STEPS) for (const sc of flow(step).screens) expect(shown(step, sc.id), `${step} ${sc.id}`).toMatchSnapshot();
  });

  it("the pieces draw the spec's own words", () => {
    const source = readFileSync(join(process.cwd(), "src/features/lesson-flow/Part12Pieces.tsx"), "utf8");
    for (const text of PIECE_TEXT) expect(source, text).toContain(text);
  });

  it("hint wording and time marks: “difference” by 0:35 (the check), started at 0:30; rows show no times", () => {
    const source = readFileSync(join(process.cwd(), "src/features/lesson-flow/Part12Pieces.tsx"), "utf8");
    for (const text of [
      "Farq haqidagi gapni 0:30 da boshlang",
      "Birinchi rasm haqidagi gapni 0:15 gacha tugating, keyin ayting: “In contrast, the second picture shows…”",
      "Ikkinchi rasmga o’z vaqtida o’tdingiz",
      "Farq o’z vaqtida aytildi",
    ])
      expect(source, text).toContain(text);
    expect(source).not.toContain("“difference” — 0:35 gacha");
    expect(source).toContain('(t.heard.at["difference"] ?? Infinity) <= 35');
  });

  it("feedback depends on the pick, in green or with the amber line (never red); 1.3 always explains", () => {
    const first = (id: string, answers: Record<string, string>) => msgsOf(screen("part-1-2-lesson-1", id).items(ctx(answers)))[0];
    const b13 = "B javobda “whereas”, “appear to be” va “while” bor: bular murakkab tuzilmalar. “Depicts”, “spacious” esa B1 dan yuqori so’zlar.";
    // 1.3 shows the explanation whatever was picked on 1.2.
    for (const pick of ["a", "b", ""]) expect(first("p12-1-3", pick ? { "p12-1-closer": pick } : {})).toMatchObject({ text: b13 });
    expect(first("p12-1-5", { "p12-1-answered": "sherbek" })).toMatchObject({ tone: "good", text: "To’g’ri! Sherbek birinchi gapdayoq javob berdi: “the main advantage is that planes are very fast”." });
    expect(first("p12-1-5", { "p12-1-answered": "dilnoza" })).toMatchObject({
      tone: "mistake",
      text: "Afsuski, yo’q. Dilnoza ravon gapirdi, lekin bitta ham afzallikni aytmadi. Demak, savolga javob berilmadi.",
    });
    // 1.6 must be answered correctly (retry), and the pronunciation buttons follow 1.3.
    const fix = screen("part-1-2-lesson-1", "p12-1-6").items(ctx()).find((i) => i.kind === "choice");
    expect(fix).toMatchObject({ kind: "choice", retry: true });
    expect(shown("part-1-2-lesson-1", "p12-1-3")).toContain('"phrases":["whereas","depicts","appear to be","spacious","the most striking difference"]');
  });

  it("example students are Sherbek and Dilnoza; pictures are the app's Part 1.2 pairs", () => {
    const audio = screen("part-1-2-lesson-1", "p12-1-4").items(ctx()).filter((i) => i.kind === "audio");
    expect(audio.map((a) => a.kind === "audio" && [a.speaker, a.seconds])).toEqual([["Dilnoza", 30], ["Sherbek", 28]]);
    for (const p of PAIRS.A) expect(readFileSync(join(process.cwd(), "public", p.src), "utf8")).toContain("<svg");
    for (const p of PAIRS.B) expect(readFileSync(join(process.cwd(), "public", p.src)).subarray(8, 12).toString("ascii")).toBe("WEBP");
  });

  it("the English model answers: MODEL_A uses the key phrases; the patterns' openings and the How-often structure", () => {
    expect(plainText(MODEL_A)).toBe(
      "The first picture depicts a young woman standing next to a running machine in a spacious gym. She appears to be taking a short break after her workout. In contrast, the second picture shows a young man running along a path in the countryside, and he seems to be enjoying the fresh air. The most striking difference is that the woman is training indoors, which is possible in any weather, while the man is exercising outdoors.",
    );
    expect(keysHeard(plainText(MODEL_A)).every(Boolean)).toBe(true);
    expect(PATTERNS.map((p) => plainText(p.model))).toEqual([
      "I believe the main reason is that the weather doesn't matter in a gym, which means that people can train all year round. For instance, my brother goes to the gym every winter.",
      "I prefer outdoor sports, mainly because fresh air is good for my health, although gyms are also good for training in winter.",
      "The last time I did sport outdoors was last weekend, when I played football with my friends. To be honest, I found it quite enjoyable, because I hadn't seen them for weeks.",
    ]);
    // The "ozim" pattern has two structures: "When did you last…?" and "How often…?".
    expect(PATTERNS.map((p) => p.structures.length)).toEqual([1, 1, 2]);
    expect(PATTERNS[2].structures.map((x) => x.opener ?? null).length).toBe(2);
    expect(PATTERNS.flatMap((p) => p.structures.map((x) => plainText(x.gaps)))).toEqual([
      "I believe the main reason is that asosiy sabab, which means that natija. For instance, misol.",
      "I prefer X, mainly because sabab, although Y is also good for nima.",
      "The last time I … was qachon, when I …. To be honest, I found it quite enjoyable / rather tiring, because ….",
      "I … about twice a week, mainly because …. To be honest, I find it quite enjoyable, because ….",
    ]);
    expect(TYPE_SET_1.map((q) => q.type)).toEqual(["sabab", "tanlash", "ozim", "sabab", "tanlash", "ozim"]);
    expect(SAY_QUESTIONS.map((q) => q.type)).toEqual(["sabab", "tanlash", "ozim"]);
    expect(BETTER_WORDS.map((w) => `${w.plain} → ${w.better}`)).toEqual([
      "busy → crowded", "big → spacious", "quiet → peaceful", "happy → cheerful", "doing sport → working out", "looking at → concentrating on", "having fun → enjoying themselves",
    ]);
  });

  it("answer map: none in lessons 0–1, 4-SAVOL in progress from 2.2, then 4 ✓ and 5 in progress in lesson 3 (one current part: P1.2-B1)", () => {
    for (const s of ["part-1-2-lesson-0", "part-1-2-lesson-1"]) expect(flow(s).screens.every((sc) => !sc.part12Map)).toBe(true);
    expect(flow("part-1-2-lesson-2").screens.map((sc) => sc.part12Map?.join(",") ?? null)).toEqual([null, ...Array(8).fill("progress,,")]);
    expect(flow("part-1-2-lesson-3").screens.every((sc) => sc.part12Map?.join(",") === "done,progress,")).toBe(true);
  });

  it("rounds get harder (full → first letters → hidden), and timed tasks start only on a tap", () => {
    const pieces = (s: string) => flow(s).screens.flatMap((sc) => sc.items(ctx())).flatMap((i) => (i.kind === "p12" ? [i] : []));
    expect(pieces("part-1-2-lesson-2").flatMap((i) => (i.piece.type === "rounds" ? [i.piece.rounds] : []))).toEqual([[1], [2], [3]]);
    expect(pieces("part-1-2-lesson-3").flatMap((i) => (i.piece.type === "rounds" ? [i.piece.rounds] : []))).toEqual([[1, 2, 3], [1, 2, 3], [1, 2, 3]]);
    // Every interactive piece holds the button back until it is done, and no lesson starts with a warm-up.
    for (const s of STEPS) {
      expect(flow(s).screens.some((sc) => sc.id.endsWith("-warmup"))).toBe(false);
      for (const p of pieces(s)) if (["rounds", "timed-read", "picture-task", "type-quiz", "follow-up"].includes(p.piece.type)) expect(p.id, p.piece.type).not.toBe("");
    }
    const items = screen("part-1-2-lesson-2", "p12-2-6").items(ctx());
    expect(part12Open(items, ctx(), false)).toBe(true);
    expect(part12Open(items, ctx({ "p12-2-say": "b1-k1-w3-t41-p0-c14" }), false)).toBe(false);
    expect(part12Open(items, ctx(), true)).toBe(false);
  });

  it("honest milestones: the 'you can now…' line only after the check passed, otherwise a retry", () => {
    const done2 = screen("part-1-2-lesson-2", "p12-2-done");
    const pass2 = ctx({ "p12-2-say": encodePicture({ both: true, keys: 5, words: 3, seconds: 41, peeks: 0, contrastAt: 14 }) });
    const fail2 = ctx({ "p12-2-say": encodePicture({ both: true, keys: 4, words: 3, seconds: 41, peeks: 0, contrastAt: 14 }) });
    const peeked = ctx({ "p12-2-say": encodePicture({ both: true, keys: 6, words: 3, seconds: 41, peeks: 1, contrastAt: 14 }) });
    expect(msgsOf(done2.items(pass2))[0]).toMatchObject({ tone: "good", text: "✓ Tabriklayman! Endi ikki rasmni 45 soniyada tasvirlay olasiz. Lekin shu yerda to’xtab qolmang: esda qolishi uchun yana ozgina mashq kerak." });
    for (const c of [fail2, peeked]) expect(msgsOf(done2.items(c))[0]).toEqual({ kind: "msg", text: "Skeletning asosini o’rgandingiz. Hali to’liq yakunlanmadi, bu normal holat: yana bir marta urinib ko’ring yoki keyingi darslarda mashq qilamiz." });
    expect(msgsOf(done2.items(ctx()))[0]).not.toHaveProperty("tone");
    expect(done2.retry).toMatchObject({ label: "Yana urinish", screenId: "p12-2-6" });
    expect(done2.retry!.when(fail2)).toBe(true);
    expect(done2.retry!.when(pass2)).toBe(false);

    const done3 = screen("part-1-2-lesson-3", "p12-3-done");
    const f = (pattern: boolean, first: boolean) => encodeFollowUp({ pattern, first, seconds: 27, peeks: 0 });
    const pass3 = ctx({ "p12-3-say-1": f(true, true), "p12-3-say-2": f(true, false), "p12-3-say-3": f(true, true) });
    const fail3 = ctx({ "p12-3-say-1": f(true, true), "p12-3-say-2": f(false, true), "p12-3-say-3": f(true, false) });
    expect(msgsOf(done3.items(pass3))[0]).toMatchObject({ tone: "good", text: "✓ Tabriklayman! Endi qo’shimcha savollarga 30 soniyada javob berishni bilasiz." });
    expect(msgsOf(done3.items(fail3))[0]).toEqual({
      kind: "msg",
      text: "Uchta qolipni o’rgandingiz, lekin bu hali to’liq degani emas. Bu normal holat. Yana bir marta urinib ko’ring yoki keyingi darsda mashq qilamiz.",
    });
    expect(done3.retry).toMatchObject({ label: "Yana urinish", screenId: "p12-3-5-1" });
    expect(done3.retry!.when(fail3)).toBe(true);
    expect(done3.retry!.when(pass3)).toBe(false);
  });

  it("free checks: both pictures, the 6 key phrases and the better words are heard in the words, not judged by AI", () => {
    expect(checkPicture(plainText(MODEL_A))).toMatchObject({ both: true, keys: 6, skeleton: true });
    expect(checkPicture("In the first picture there is a plane. The plane is fast.")).toEqual({ both: false, keys: 0, skeleton: false, words: 0 });
    expect(checkPicture("The first picture shows a crowded plane, in contrast the second one is peaceful. The difference is the speed.")).toMatchObject({ both: true, skeleton: false, words: 2 });
  });

  it("2.6 pass rule: both pictures, at least 5 of 6 key phrases, and no skeleton peek", () => {
    const r = (o: Partial<Parameters<typeof encodePicture>[0]>) => ctx({ "p12-2-say": encodePicture({ both: true, keys: 5, words: 0, seconds: 40, peeks: 0, contrastAt: 14, ...o }) });
    expect(pictureTaskPassed(r({}), "p12-2-say")).toBe(true);
    expect(pictureTaskPassed(r({ keys: 6 }), "p12-2-say")).toBe(true);
    expect(pictureTaskPassed(r({ keys: 4 }), "p12-2-say")).toBe(false);
    expect(pictureTaskPassed(r({ both: false }), "p12-2-say")).toBe(false);
    expect(pictureTaskPassed(r({ peeks: 1 }), "p12-2-say")).toBe(false);
    expect(pictureTaskPassed(ctx(), "p12-2-say")).toBe(false);
  });

  it("2.6 fail loops back to 2.4c once; 2.5 is skipped on the second pass; a second fail goes on", () => {
    const six = screen("part-1-2-lesson-2", "p12-2-6");
    const failed = ctx({ "p12-2-say": encodePicture({ both: true, keys: 3, words: 0, seconds: 40, peeks: 0, contrastAt: 14 }) });
    const looped = ctx({ ...failed.answers, "p12-2-loop": "1" });
    const passed = ctx({ "p12-2-say": encodePicture({ both: true, keys: 6, words: 0, seconds: 40, peeks: 0, contrastAt: 14 }) });
    expect(six.nextBack).toMatchObject({ screenId: "p12-2-4-r3" });
    expect(six.nextBack!.when(failed)).toBe(true);
    expect(six.nextBack!.when(looped)).toBe(false);
    expect(six.nextBack!.when(passed)).toBe(false);
    expect(six.nextBack!.when(ctx())).toBe(false);
    expect(screen("part-1-2-lesson-2", "p12-2-5").skip!(looped)).toBe(true);
    expect(screen("part-1-2-lesson-2", "p12-2-5").skip!(failed)).toBe(false);
    // Going back clears the 2.6 result and the third ladder run, and remembers the loop.
    const results = { answers: { ...failed.answers, "p12-2-r3": "peek-0" }, roundPeeks: {}, practice: {} };
    expect(clearLessonRetryResults("part-1-2-lesson-2", "p12-2-4-r3", results).answers).toEqual({ "p12-2-loop": "1" });
  });

  it("results are kept next to the lesson progress as short answers the server accepts (no new tables)", () => {
    const pic = { both: true, keys: 5, words: 3, seconds: 41, peeks: 2, contrastAt: null };
    expect(decodePicture(encodePicture(pic))).toEqual(pic);
    expect(encodePicture(pic)).toMatch(/^[A-Za-z0-9_-]{1,60}$/);
    const fu = { pattern: true, first: false, seconds: 30, peeks: 1 };
    expect(decodeFollowUp(encodeFollowUp(fu))).toEqual(fu);
    expect(decodeQuiz(encodeQuiz(3, 5))).toEqual({ set1: 3, set2: 5 });
    expect(decodeQuiz(encodeQuiz(5, null))).toEqual({ set1: 5, set2: null });
    for (const step of STEPS) expect(isProgressStep(step)).toBe(true);
    expect(isProgressStep("part-1-2-lesson-9")).toBe(false);
    const answers = { "p12-2-say": encodePicture(pic), "p12-3-say-1": encodeFollowUp(fu), "p12-3-quiz": encodeQuiz(3, 5), "p12-2-r1": "peek-0", "p12-2-timing": "c1-d0" };
    expect(parseResume({ index: 3, at: Date.now(), answers })?.answers).toEqual(answers);
    // Old stored picture results (skeleton flag) no longer decode.
    expect(decodePicture("b1-k1-w3-t41-p0-c14")).toMatchObject({ keys: 1 });
  });

  it("a retry clears only the result its milestone checks", () => {
    const results = { answers: { "p12-2-say": "b1-k0-w1-t20-p0-cx", "p12-2-r3": "peek-0" }, roundPeeks: {}, practice: {} };
    expect(clearLessonRetryResults("part-1-2-lesson-2", "p12-2-6", results).answers).toEqual({ "p12-2-r3": "peek-0" });
    const three = { answers: { "p12-3-say-1": "q1-a1-t20-p0", "p12-3-say-2": "q0-a1-t20-p0", "p12-3-say-3": "q1-a0-t20-p0", "p12-3-quiz": "s5-x" }, roundPeeks: {}, practice: {} };
    expect(clearLessonRetryResults("part-1-2-lesson-3", "p12-3-5-1", three).answers).toEqual({ "p12-3-quiz": "s5-x" });
  });
});
