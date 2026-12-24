import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => new Map() }));
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { withoutTags, type VoiceTurn } from "@/domain/voice-chat";
import { NOT_DONE_PART } from "@/features/mock-result/part-source";
import { demoMockAnswer, demoMockResult } from "@/server/demo/demo-mock";
import { answerFrom, buildCoach } from "@/server/voice-chat/coach";
import { GeminiVoiceModel } from "@/server/voice-chat/voice";
import { wav } from "./wav";

/** The coach after a mock against the real model: the demo mock, one part at a time, and a learner who improves slowly. Read by eye. */
const apiKey = process.env.GEMINI_API_KEY ?? "";
const FACTS = ["Full mock exams finished so far: 2 (this one included).", "Main problem in an earlier mock (2026-12-18): Part 2: Siz 3-savolni tashlab ketdingiz.", "Their real exam is in 6 days."];
const TRIES: Record<ExamPartId, string[]> = {
  "1.1": ["I like school.", "I like my school because my friends is there.", "Because my friends are there. For example, we play chess after the lessons."],
  "1.2": ["Uh, second picture is supermarket.", "The main difference is first picture is outside and second is inside.", "If I compare both pictures, I would say that the main difference is that the market is outside but the supermarket is inside."],
  "2": ["Uh, yes, they should.", "Yes, I think young people should keep traditions because it connects them with their family.", "Men tushunmadim, yana bir marta ayting."],
  "3": ["I think ban cars is good.", "In my opinion, cities should ban cars slowly, because people need time to change their habits.", "Is it enough for C1?", "Okay, thank you."],
};

const ASKED = [
  "Part 2 da mavzu sir haqida tushsa, tayyor hikoyamni qanday moslashtiraman?",
  "Part 3 da sabab topolmasam nima qilaman?",
  "Rasmlarni tasvirlashni qanday gaplar bilan boshlay?",
  "Part 1.1 da besh ball olish uchun nima qilishim kerak?",
  "CEFRO ilovasi qancha turadi va u nima qila oladi?",
  "Imtihonda nechta examiner o'tiradi?",
];

describe.skipIf(!apiKey)("the coach, live", () => {
  it("goes over a mock part by part", async () => {
    mkdirSync("eval-reports", { recursive: true });
    const out: string[] = ["# The coach, live"];
    const add = (line: string) => {
      out.push(line);
      writeFileSync("eval-reports/coach.md", out.join("\n"));
    };
    const model = (voice: string) => new GeminiVoiceModel({ apiKey, replyModel: "gemini-3.8-flash", speechModel: "gemini-3.8-flash-lite-tts", backupSpeechModel: "gemini-3.8-flash-tts", voice });
    const learner = model("Leda");
    const cefro = model("Puck");
    const made = await cefro.prepare();
    add(`Knowledge kept at Google: ${made?.inputTokens ?? 0} tokens read; asked again: ${(await cefro.prepare())?.inputTokens ?? 0}`);
    const whole = await demoMockResult();
    for (const part of ["1.1", "1.2", "2", "3"] as const) {
      const answer = answerFrom(await demoMockAnswer(part));
      const { brief } = buildCoach({ mock: { ...whole, parts: whole.parts.map((p) => (p.part === part ? p : NOT_DONE_PART(p.part))) }, answerOf: () => answer, facts: FACTS })!;
      const turns: VoiceTurn[] = [];
      const say = async (audio: { data: Buffer; mimeType: string } | null, step: "opening" | "try" | "last", left: number) => {
        const from = performance.now();
        const reply = await cefro.reply({ audio, question: null, turns, coach: { brief, step, left } });
        expect(reply.say).not.toBeNull();
        turns.push({ heard: reply.heard, said: withoutTags(reply.say!) });
        add(`- (${step}, ${((performance.now() - from) / 1000).toFixed(1)} s, ${reply.usage.inputTokens} in, ${reply.usage.cachedInputTokens} of them cached, ${reply.usage.outputTokens} out) heard "${reply.heard}"\n  Cefro: ${reply.say}`);
      };
      add(`\n## Part ${part}`);
      await say(null, "opening", 6);
      for (const [i, line] of TRIES[part].entries()) {
        const parts: Buffer[] = [];
        await new Promise((r) => setTimeout(r, 6_500)); // Google: 10 spoken texts a minute
        for await (const piece of learner.speak(line)) parts.push(piece);
        expect(parts.length).toBeGreaterThan(0);
        await say({ data: wav(Buffer.concat(parts)), mimeType: "audio/wav" }, i === TRIES[part].length - 1 ? "last" : "try", 5 - i);
      }
    }
    // Does he know what the teacher knows? Asked in the free talk, as a student would.
    add("\n## Questions about the lessons and the app");
    for (const line of ASKED) {
      const parts: Buffer[] = [];
      await new Promise((r) => setTimeout(r, 6_500)); // Google: 10 spoken texts a minute
        for await (const piece of learner.speak(line)) parts.push(piece);
      const reply = await cefro.reply({ audio: { data: wav(Buffer.concat(parts)), mimeType: "audio/wav" }, question: null, turns: [], facts: FACTS });
      add(`- (${reply.usage.inputTokens} in, ${reply.usage.cachedInputTokens} cached) "${reply.heard}"\n  Cefro: ${reply.say}`);
    }
  }, 900_000);
});
