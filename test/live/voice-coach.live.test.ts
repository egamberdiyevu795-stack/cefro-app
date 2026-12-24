import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { describe, it } from "vitest";
import { GoogleGenAI, Modality } from "@google/genai";
import { VOICE_STYLE } from "@/server/voice-chat/prompt";
const apiKey = process.env.GEMINI_API_KEY ?? "";
const TEXTS = [
  "Yana maktabga qochib ketdingiz-ku! <laugh> Savol oila haqida. Qani, I spend the most time with my mother, because, deb oxirigacha ayting-chi?",
  "Vahimaga o‘rin yo‘q! <chuckle> 5 ta qutqaruvchi sabab bor: vaqt, pul, sog‘liq, kelajak yoki xavfsizlik. Bular deyarli har qanday mavzuga tushadi.",
];
const config = { responseModalities: [Modality.AUDIO], speechConfig: { voiceConfig: { voice: "Puck" } } };
const contents = (text: string) => [{ role: "user", parts: [{ text, speechMetadata: { style: VOICE_STYLE } }] }];
describe.skipIf(!apiKey)("samples", () => {
  it("records", async () => {
    mkdirSync("eval-reports", { recursive: true });
    const ai = new GoogleGenAI({ apiKey });
    const out: string[] = [];
    const save = (name: string, r: { candidates?: { content?: { parts?: { inlineData?: { data?: string } }[] } }[]; usageMetadata?: unknown }) => {
      const pcm = Buffer.concat((r.candidates?.[0]?.content?.parts ?? []).map((p) => Buffer.from(p.inlineData?.data ?? "", "base64")));
      writeFileSync("/tmp/x.pcm", pcm);
      execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "/tmp/x.pcm", "-b:a", "64k", "/tmp/x.mp3"]);
      out.push(`@@${name}`, ...(readFileSync("/tmp/x.mp3").toString("base64").match(/.{1,3000}/g) ?? []), `##${(pcm.length / 48000).toFixed(1)}s`);
    };
    const attempt = async (name: string, f: () => Promise<void>) => { try { await f(); } catch (e) { out.push(`!!${name} ${String(e).replace(/\s+/g, " ").slice(0, 400)}`); } };
    for (const [i, t] of TEXTS.entries()) {
      await attempt(`lite${i}`, async () => save(`lite${i}`, (await ai.models.generateContent({ model: "gemini-3.8-flash-lite-tts", contents: contents(t), config })) as never));
      await attempt(`main${i}`, async () => save(`main${i}`, (await ai.models.generateContent({ model: "gemini-3.8-flash-tts", contents: contents(t), config })) as never));
    }
    if (out.some((l) => l.startsWith("!!main"))) await attempt("batch", async () => {
      let job = await ai.batches.create({ model: "gemini-3.8-flash-tts", src: TEXTS.map((t) => ({ contents: contents(t), config })) as never });
      for (let i = 0; i < 40 && !/SUCCEEDED|FAILED|CANCELLED|EXPIRED/.test(String(job.state)); i++) { await new Promise((r) => setTimeout(r, 10_000)); job = await ai.batches.get({ name: job.name! }); }
      out.push(`!!batch ${job.state} ${job.name}`);
      job.dest?.inlinedResponses?.forEach((r, i) => (r.response ? save(`main${i}`, r.response as never) : out.push(`!!batch${i} ${JSON.stringify(r.error).slice(0, 300)}`)));
    });
    writeFileSync("eval-reports/samples.md", out.join("\n"));
  }, 600_000);
});
