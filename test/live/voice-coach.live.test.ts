import { mkdirSync, writeFileSync } from "node:fs";
import { describe, it, vi } from "vitest";
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => new Map() }));
import { GeminiVoiceModel } from "@/server/voice-chat/voice";
import { wav } from "./wav";
const apiKey = process.env.GEMINI_API_KEY ?? "";
describe.skipIf(!apiKey)("one question", () => {
  it("asks", async () => {
    mkdirSync("eval-reports", { recursive: true });
    const m = new GeminiVoiceModel({ apiKey, replyModel: "gemini-3.8-flash", speechModel: "gemini-3.8-flash-lite-tts", voice: "Leda" });
    await m.prepare();
    const p: Buffer[] = [];
    for await (const x of m.speak("Imtihonda nechta ekzaminator o‘tiradi? Yozuvni odam tekshiradimi yoki kompyutermi?")) p.push(x);
    const out: string[] = [];
    for (let i = 0; i < 5; i++) { const r = await m.reply({ audio: { data: wav(Buffer.concat(p)), mimeType: "audio/wav" }, question: null, turns: [], facts: [] }); out.push(`- ${r.usage.cachedInputTokens} "${r.heard}" -> ${r.say}`); }
    writeFileSync("eval-reports/one.md", out.join("\n"));
  }, 200_000);
});
