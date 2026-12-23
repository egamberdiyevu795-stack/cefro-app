import { mkdirSync, writeFileSync } from "node:fs";
import { describe, it } from "vitest";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { GeminiVoiceModel } from "@/server/voice-chat/voice";
import { REPLY_SCHEMA, SYSTEM_PROMPT, contextText } from "@/server/voice-chat/prompt";
const apiKey = process.env.GEMINI_API_KEY ?? "";
const LINES = ["My friend give me advice, he say you must study English every day, that's all.", "I think young people should not always follow older people, because the world has changed. For instance, my grandfather told me to become an accountant."];
describe.skipIf(!apiKey)("speed", () => {
  it("compares models", async () => {
    mkdirSync("eval-reports", { recursive: true });
    const out: string[] = [];
    const v = new GeminiVoiceModel({ apiKey, replyModel: "x", speechModel: "gemini-3.8-flash-tts", voice: "Leda" });
    const ai = new GoogleGenAI({ apiKey });
    for (const line of LINES) {
      const parts: Buffer[] = [];
      for await (const p of v.speak(line)) parts.push(p);
      const data = Buffer.concat(parts);
      const head = Buffer.alloc(44);
      head.write("RIFF", 0); head.writeUInt32LE(36 + data.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(24000, 24); head.writeUInt32LE(48000, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(data.length, 40);
      const audio = Buffer.concat([head, data]).toString("base64");
      for (const [model, level] of [["gemini-3.8-flash", ThinkingLevel.LOW], ["gemini-3.6-flash", ThinkingLevel.MINIMAL], ["gemini-3.5-flash", ThinkingLevel.MINIMAL], ["gemini-3.1-flash-lite", ThinkingLevel.MINIMAL]] as const)
        for (let n = 0; n < 2; n++) {
          const t = performance.now();
          let first = 0, say = 0, text = "";
          try {
            const s = await ai.models.generateContentStream({ model, contents: [{ role: "user", parts: [{ text: contextText("Describe a time when you received advice from someone.", []) }, { inlineData: { mimeType: "audio/wav", data: audio } }] }],
              config: { systemInstruction: SYSTEM_PROMPT, temperature: 1, maxOutputTokens: 2000, responseMimeType: "application/json", responseJsonSchema: { ...REPLY_SCHEMA, propertyOrdering: ["speech", "say", "heard"] }, thinkingConfig: { thinkingLevel: level } } });
            for await (const c of s) { text += c.text ?? ""; first ||= performance.now() - t; if (!say && /"say"\s*:\s*"(?:[^"\\]|\\.)*"/.test(text)) say = performance.now() - t; }
            out.push(`${model} ${level}: first ${(first / 1000).toFixed(1)} say ${(say / 1000).toFixed(1)} all ${((performance.now() - t) / 1000).toFixed(1)} | ${text.replace(/\s+/g, " ")}`);
          } catch (e) { out.push(`${model} ${level}: ${(e as Error).message.slice(0, 160)}`); }
          writeFileSync("eval-reports/speed.md", out.join("\n"));
        }
    }
  }, 600_000);
});
