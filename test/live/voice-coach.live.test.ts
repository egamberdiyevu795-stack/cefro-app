import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => new Map() }));
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { withoutTags, type VoiceTurn } from "@/domain/voice-chat";
import { explainMultilevel } from "@/features/explain/explain";
import { NOT_DONE_PART } from "@/features/mock-result/part-source";
import { demoMockAnswer, demoMockResult } from "@/server/demo/demo-mock";
import { answerFrom, buildCoach, type CoachAnswer } from "@/server/voice-chat/coach";
import { GeminiVoiceModel } from "@/server/voice-chat/voice";
import { LIVE_36_FLASH_FIXTURES } from "../fixtures/live-3.6-flash";
import { wav } from "./wav";

/** The coach against the real model, one student situation at a time (Umid, 26 Dec: teach first, then let them say it). Read by eye. */
const apiKey = process.env.GEMINI_API_KEY ?? "";

/** A stored result with just what the verdict reads. */
function scored(o: { level: string; language: number; topic: number; statuses?: string[]; evidence: string[] }): MultilevelResult {
  const r = structuredClone(LIVE_36_FLASH_FIXTURES["A2-b1-all-three"].runs[0].evaluation.result) as MultilevelResult;
  r.assessment.questions.forEach((q, i) => Object.assign(q, { status: o.statuses?.[i] ?? "on_topic", evidence: o.evidence[i] ?? "" }));
  const band = Math.min(o.language, o.topic);
  Object.assign(r.scoring, { language_level: o.level, language_cap: o.language, topic_cap: o.topic, band, band_max: 5, target_band: 4, meets_target: band >= 4, zero_reason: null, on_topic_count: (o.statuses ?? []).filter((s) => s !== "on_topic").length ? 2 : 3 });
  r.assessment.errors = [];
  r.assessment.error_patterns = [];
  return r;
}

const ADVICE = ["I would like to talk about the advice I got from my father. When I was sixteen, I wanted to leave school and start working, but he told me to finish my studies first.", "And I followed my father's advice. Even though I did not understand it back then, after a while I realised that it changed my life. I entered a good university and I felt really proud.", "I think young people should follow advice from older people, because they have more experience. For example, my cousin did not listen to his parents, and now he regrets it."];
const FLUENT = ["In the first picture, I can see a man and a woman at a market. They are smiling and she is holding some berries. In the second picture, there is a family in a supermarket.", "Well, there is a big market near my house. Last Sunday I went there with my mother. It was very hot and there were many cars. After that we came home and cooked plov together.", "I think some people prefer supermarkets because everything is in one place."];
const WEAK = ["On first picture I see two people. They is in the market. They are buy vegetables. On second picture I see family. Supermarket is more bigger than market.", "People like local market because it is more cheaper. My mother always go to market because she can to speak with seller.", "Some people like supermarket because it is clean and have many things."];

interface Case {
  name: string;
  part: ExamPartId;
  result?: MultilevelResult;
  answer?: CoachAnswer;
  lines: string[];
}
const answerOf = (taskId: string, said: string[]): CoachAnswer => ({ taskId, transcript: said.join(" "), evidence: said });
const CASES: Case[] = [
  { name: "Part 2, 4 of 5, only the level (Umid's own case)", part: "2", result: scored({ level: "B2", language: 4, topic: 5, evidence: ADVICE }), answer: answerOf("b2-part2-advice-from-someone", ADVICE), lines: ["Had it not been for my father's advice, I would never have entered the university.", "Bitta shu gap bilan aniq besh ball olamanmi?", "Tushundim, rahmat."] },
  { name: "Part 1.2, fluent, question 5 not answered", part: "1.2", result: scored({ level: "B1", language: 4, topic: 3, statuses: ["on_topic", "off_topic", "on_topic"], evidence: FLUENT }), answer: answerOf("b1-part1-2-shopping", FLUENT), lines: ["I think people like local markets because the food is fresh.", "Yana nimani o'zgartirishim kerak?"] },
  { name: "Part 1.2, all answered, simple English", part: "1.2", result: scored({ level: "B1", language: 4, topic: 5, evidence: WEAK }), answer: answerOf("b1-part1-2-shopping", WEAK), lines: ["The most striking difference is market is outside, while supermarket inside.", "Okay, thank you."] },
  { name: "Part 3, the demo mock", part: "3", lines: ["Tushunmadim, nega bunday?"] },
];

describe.skipIf(!apiKey)("the coach, live", () => {
  it("teaches first, one student at a time", async () => {
    mkdirSync("eval-reports", { recursive: true });
    const out: string[] = ["# The coach, live"];
    const add = (line: string) => {
      out.push(line);
      writeFileSync("eval-reports/coach.md", out.join("\n"));
    };
    const model = (voice: string) => new GeminiVoiceModel({ apiKey, replyModel: "gemini-3.8-flash", speechModel: "gemini-3.8-flash-lite-tts", backupSpeechModel: "gemini-3.8-flash-tts", voice });
    const learner = model("Leda");
    const cefro = model("Puck");
    await cefro.prepare();
    const whole = await demoMockResult();
    for (const c of CASES) {
      const answer = c.answer ?? answerFrom(await demoMockAnswer(c.part));
      const parts = whole.parts.map((p) => {
        if (p.part !== c.part) return NOT_DONE_PART(p.part);
        if (!c.result) return p;
        const { band, band_max } = c.result.scoring;
        return { ...p, band: { ...p.band!, band, bandMax: band_max, label: c.result.scoring.label }, explanation: explainMultilevel(c.result, c.part) };
      });
      const { brief } = buildCoach({ mock: { ...whole, parts }, answerOf: () => answer, facts: ["Their real exam is in 12 days."] })!;
      add(`\n## ${c.name}\n${brief.split("\n").filter((l) => /Point A|TEACH|The problem|What to do/.test(l)).join("\n")}`);
      const turns: VoiceTurn[] = [];
      const say = async (audio: { data: Buffer; mimeType: string } | null, step: "opening" | "try" | "last", left: number) => {
        const from = performance.now();
        const reply = await cefro.reply({ audio, question: null, turns, coach: { brief, step, left } });
        expect(reply.say).not.toBeNull();
        turns.push({ heard: reply.heard, said: withoutTags(reply.say!) });
        add(`- (${step}, ${((performance.now() - from) / 1000).toFixed(1)} s, ${reply.say!.split(/\s+/).length} words) heard "${reply.heard}"\n  Cefro: ${reply.say}`);
      };
      await say(null, "opening", 4);
      for (const [i, line] of c.lines.entries()) {
        const sound: Buffer[] = [];
        await new Promise((r) => setTimeout(r, 6_500)); // Google: 10 spoken texts a minute
        for await (const piece of learner.speak(line)) sound.push(piece);
        await say({ data: wav(Buffer.concat(sound)), mimeType: "audio/wav" }, i === c.lines.length - 1 ? "last" : "try", 3 - i);
      }
    }
  }, 900_000);
});
