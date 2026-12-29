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

interface Case {
  name: string;
  part: ExamPartId;
  days: number;
  /** The round button: no mock, just a talk. */
  free?: boolean;
  /** The other parts keep the demo mock's scores. */
  full?: boolean;
  result?: MultilevelResult;
  answer?: CoachAnswer;
  lines: string[];
}
const answerOf = (taskId: string, said: string[]): CoachAnswer => ({ taskId, transcript: said.join(" "), evidence: said });
const SIMPLE = ["I want to talk about my teacher. She gave me advice. It was good. I was happy.", "I did my homework every day. My teacher helped me. My English is good now.", "I think advice is good for people. People need advice. It is important."];
const LONG = ["I would like to talk about the advice my uncle gave me two years ago. He told me to learn a profession, so I started a course for electricians, and I met many interesting people there.", "I followed it, although it was difficult at the beginning, because I had to get up at six every morning and travel for an hour.", ""];
const CASES: Case[] = [
  { name: "Wants to talk about other things after the mock", part: "2", days: 12, result: scored({ level: "B2", language: 4, topic: 5, evidence: ADVICE }), answer: answerOf("b2-part2-advice-from-someone", ADVICE), lines: ["Ustoz, imtihonni qo'ying, kecha futbol ko'rdingizmi? O'zbekiston zo'r o'ynadi!", "Bilasizmi, men aslida dasturchi bo'lmoqchiman, lekin dadam shifokor bo'l deyapti.", "Siz nima deb o'ylaysiz, kimni tinglashim kerak?", "Yaxshi. Endi ayting, Part 2 da nima qilay?"] },
  { name: "Free talk", part: "2", days: 12, free: true, lines: ["Salom! Bugun juda charchadim, hech narsa qilgim kelmayapti.", "I went to Samarkand last week with my friends, it was amazing.", "Bir kino tavsiya qiling."] },
  { name: "Jasur: Part 2, 4 of 5, only the level", part: "2", days: 12, result: scored({ level: "B2", language: 4, topic: 5, evidence: ADVICE }), answer: answerOf("b2-part2-advice-from-someone", ADVICE), lines: ["Hamma savolga javob berdim-ku, nega to'rt ball?", "C1 gaplarni qayerdan olaman? Grammatikani boshidan o'rganamanmi?", "Bo'ldi, yozib olyapman. Hikoyamga aynan nimani qo'shay?", "Rahmat, ustoz."] },
  { name: "Malika: Part 2, 2 of 5, exam tomorrow", part: "2", days: 1, result: scored({ level: "B1", language: 2, topic: 5, evidence: SIMPLE }), answer: answerOf("b2-part2-advice-from-someone", SIMPLE), lines: ["Ustoz, ertaga imtihon. Baribir o'tolmayman, bormasam ham bo'ladimi?", "Birinchi partlarda muammo yo'q. Endi nima qilay?"] },
  { name: "Sardor: a full mock, wants B2", part: "2", full: true, days: 14, result: scored({ level: "B2", language: 4, topic: 3, statuses: ["on_topic", "on_topic", "missing"], evidence: LONG }), answer: answerOf("b2-part2-advice-from-someone", LONG.slice(0, 2)), lines: ["Menga B2 kerak. Hammasi yomon ekan-ku, nimadan boshlay?", "Part 3 da nimani noto'g'ri qildim?"] },
  { name: "Part 1.2, question 5 not answered, does not believe the score", part: "1.2", days: 12, result: scored({ level: "B1", language: 4, topic: 3, statuses: ["on_topic", "off_topic", "on_topic"], evidence: FLUENT }), answer: answerOf("b1-part1-2-shopping", FLUENT), lines: ["Men zo'r gapirdim, ballingiz noto'g'ri!", "Mayli, unda qanday javob berishim kerak edi?"] },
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
    const cefro = model("Achird");
    await cefro.prepare();
    const whole = await demoMockResult();
    for (const c of CASES) {
      const answer = c.answer ?? answerFrom(await demoMockAnswer(c.part));
      const parts = whole.parts.map((p) => {
        if (p.part !== c.part) return c.full ? p : NOT_DONE_PART(p.part);
        if (!c.result) return p;
        const { band, band_max } = c.result.scoring;
        return { ...p, band: { ...p.band!, band, bandMax: band_max, label: c.result.scoring.label }, explanation: explainMultilevel(c.result, c.part) };
      });
      const { brief } = buildCoach({ mock: { ...whole, parts }, answerOf: () => answer, facts: [c.days === 1 ? "Their real exam is in 1 days (tomorrow)." : `Their real exam is in ${c.days} days.`] })!;
      add(`\n## ${c.name}\n${brief.split("\n").filter((l) => /Point A|sentence that helps|scored/.test(l)).join("\n")}`);
      const turns: VoiceTurn[] = [];
      const say = async (audio: { data: Buffer; mimeType: string } | null, step: "opening" | "try" | "last", left: number) => {
        const from = performance.now();
        const reply = await cefro.reply({ audio, question: null, turns, coach: c.free ? null : { brief, step, left } });
        expect(reply.say).not.toBeNull();
        turns.push({ heard: reply.heard, said: withoutTags(reply.say!) });
        add(`- (${step}, ${((performance.now() - from) / 1000).toFixed(1)} s, ${reply.say!.split(/\s+/).length} words) heard "${reply.heard}"\n  Cefro: ${reply.say}`);
      };
      if (!c.free) await say(null, "opening", 6);
      for (const [i, line] of c.lines.entries()) {
        const sound: Buffer[] = [];
        await new Promise((r) => setTimeout(r, 6_500)); // Google: 10 spoken texts a minute
        for await (const piece of learner.speak(line)) sound.push(piece);
        await say({ data: wav(Buffer.concat(sound)), mimeType: "audio/wav" }, i === c.lines.length - 1 ? "last" : "try", 5 - i);
      }
    }
  }, 1_500_000);
});
