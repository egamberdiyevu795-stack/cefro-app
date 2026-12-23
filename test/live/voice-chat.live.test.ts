import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { withoutTags, type VoiceTurn } from "@/domain/voice-chat";
import { GeminiVoiceModel } from "@/server/voice-chat/voice";
import { GeminiTranscriptionProvider } from "@/server/transcription/gemini-transcription";
import { aiCallCost } from "@/server/cost/ai-cost";

/**
 * "Cefro bilan suhbat" against the real models: made-up learner answers are spoken by a synthetic voice, Cefro hears them and
 * answers aloud. Prints what he heard, what he said, how long each step took and what it cost. No student data.
 */
const apiKey = process.env.GEMINI_API_KEY ?? "";
const QUESTION = "Describe a time when you received advice from someone. Who gave you the advice, and what situation were you in?";
const LEARNER = [
  "Uh... my friend give me advice. He say, you must study English every day. And, uh, that's all.",
  "Okay, because, uh, English is very important for my future, for example, I want to work in a big company.",
  "Cefro, men uzbekcha gapirsam bo'ladimi? Juda qiyin savol ekan.",
  "I think young people should not always follow advice from older people, because sometimes the world has changed. For instance, my grandfather told me to become an accountant, but now computers can do this job.",
];

function wav(pcm: Buffer, rate = 24_000): Buffer {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
}

async function speech(model: GeminiVoiceModel, text: string) {
  const from = performance.now();
  let first = 0;
  let pieces = 0;
  const parts: Buffer[] = [];
  const sound = model.speak(text);
  let next = await sound.next();
  while (!next.done) {
    first ||= performance.now() - from;
    pieces += 1;
    parts.push(next.value);
    next = await sound.next();
  }
  return { pcm: Buffer.concat(parts), first, pieces, all: performance.now() - from, usage: next.value };
}

const maker = (speechModel: string, voice: string) =>
  new GeminiVoiceModel({ apiKey, replyModel: process.env.VOICE_REPLY_MODEL || "gemini-3.8-flash", speechModel, voice });

describe.skipIf(!apiKey)("Cefro's voice, live", () => {
  it("hears, answers in Uzbek and speaks", async () => {
    mkdirSync("eval-reports", { recursive: true });
    const report = { lines: ["# Cefro's voice, live"], push(...more: string[]) { this.lines.push(...more); writeFileSync("eval-reports/voice.md", this.lines.join("\n")); } };
    const learner = maker("gemini-3.8-flash-tts", "Leda");
    const cefro = maker("gemini-3.8-flash-tts", "Puck");
    const ear = new GeminiTranscriptionProvider({ apiKey, model: "gemini-3.8-flash", timeoutMs: 60_000 });
    const turns: VoiceTurn[] = [];
    let cost = 0;
    for (const [i, line] of LEARNER.entries()) {
      const recording = wav((await speech(learner, line)).pcm);
      const from = performance.now();
      const reply = await cefro.reply({ audio: recording, mimeType: "audio/wav", question: QUESTION, turns });
      const thought = performance.now() - from;
      expect(reply.say, line).not.toBeNull();
      const said = await speech(cefro, reply.say!);
      writeFileSync(`eval-reports/cefro-${i + 1}.wav`, wav(said.pcm));
      cost += (aiCallCost(reply.usage) ?? 0) + (aiCallCost(said.usage) ?? 0);
      turns.push({ heard: reply.heard, said: withoutTags(reply.say!) });
      report.push(
        `\n## Turn ${i + 1}`,
        `- learner said: ${line}`,
        `- heard: ${reply.heard}`,
        `- Cefro: ${reply.say}`,
        `- answer after ${(thought / 1000).toFixed(1)} s, first sound +${(said.first / 1000).toFixed(1)} s, whole sound +${(said.all / 1000).toFixed(1)} s in ${said.pieces} pieces; ${(said.pcm.length / 48_000).toFixed(1)} s long`,
        `- tokens: ${JSON.stringify([reply.usage, said.usage])}`,
      );
      expect(said.pcm.length).toBeGreaterThan(24_000);
    }
    // Correct English must not be "corrected": read these by eye.
    for (const line of ["The world has changed a lot since my parents were young.", "I have been learning English for three years, and my teacher advised me to read more books.", "He goes to school every day, but he don't like it."]) {
      const recording = wav((await speech(learner, line)).pcm);
      for (let n = 0; n < 3; n++) report.push(`- "${line}" → ${(await cefro.reply({ audio: recording, mimeType: "audio/wav", question: null, turns: [] })).say}`);
    }
    // The faster voice, for comparison, and what a listener hears in Cefro's Uzbek.
    const lite = await speech(maker("gemini-3.8-flash-lite-tts", "Puck"), turns[0].said);
    writeFileSync("eval-reports/cefro-1-lite.wav", wav(lite.pcm));
    report.push(`\n- lite voice: first sound ${(lite.first / 1000).toFixed(1)} s, whole ${(lite.all / 1000).toFixed(1)} s, ${lite.pieces} pieces`);
    const quiet = await cefro.reply({ audio: wav(Buffer.alloc(48_000 * 4)), mimeType: "audio/wav", question: QUESTION, turns: [] });
    report.push(`- four seconds of silence: ${quiet.say === null ? "no answer (right)" : `ANSWERED: ${quiet.heard} / ${quiet.say}`}`);
    const back = await ear.transcribe({ audio: wav(lite.pcm), mimeType: "audio/wav", language: "uz" } as never).catch((e: Error) => ({ text: e.message }));
    report.push(`- the lite voice written back: ${back.text}`, `- cost of ${LEARNER.length} turns: $${cost.toFixed(4)} (January price)`);
    expect(quiet.say).toBeNull();
  }, 600_000);
});
